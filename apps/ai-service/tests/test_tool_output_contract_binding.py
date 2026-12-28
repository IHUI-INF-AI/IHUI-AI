# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P2-10 工具面收紧 + 39 枚 TOOL_OUTPUT_SCHEMAS 绑定运行期 MCPTool 单测。"""

from __future__ import annotations

from app.services.mcp_server import _TOOLS, _MODEL_HIDDEN_TOOL_ALIASES, mcp_server
from app.services.tool_output_schemas import AUTO_OUTPUT_SCHEMAS
from app.services.tool_schema import TOOL_OUTPUT_SCHEMAS
from app.services.tool_search import DEFAULT_CORE_TOOLS


def test_core_tools_trimmed_to_eight_to_ten():
    assert 8 <= len(DEFAULT_CORE_TOOLS) <= 10
    # 最小闭环仍在:读/列/搜/写/改/跑/问/交付/契约/程序化调用
    assert {
        "get_tool_schema",
        "read_file",
        "list_files",
        "search_codebase",
        "write_file",
        "file_edit",
        "run_command",
        "ask_user_question",
        "present_files",
        "run_python",
    } <= set(DEFAULT_CORE_TOOLS)
    # 被移出常驻的工具仍须在注册表(可按名动态装载),不是被删掉
    registered = {tool.name for tool in _TOOLS}
    for name in (
        "web_search",
        "browser_navigate",
        "browser_screenshot",
        "computer_screenshot_screen",
        "todo_read",
        "todo_write",
        "invoke_tools_batch",
    ):
        assert name in registered, f"{name} 被移出常驻后必须仍在注册表可被动态装载"


def test_all_39_tool_output_schemas_bound_to_runtime_mcp_tools():
    assert len(TOOL_OUTPUT_SCHEMAS) == 39
    by_name = {tool.name: tool for tool in mcp_server.list_tools(include_hidden_aliases=True)}
    unbound = []
    for name in TOOL_OUTPUT_SCHEMAS:
        tool = by_name.get(name)
        if tool is None or not isinstance(tool.output_schema, dict):
            unbound.append(name)
            continue
        assert tool.output_schema.get("properties"), f"{name} output_schema 缺少 properties"
    assert unbound == [], f"运行期 MCPTool 未绑定输出契约: {unbound}"


def test_tool_output_schema_fills_auto_gap_without_mutating_registry():
    """AUTO_OUTPUT_SCHEMAS 未覆盖的 14 枚由 TOOL_OUTPUT_SCHEMAS 补齐;注册表原对象不被改写。"""
    missing_in_auto = sorted(set(TOOL_OUTPUT_SCHEMAS) - set(AUTO_OUTPUT_SCHEMAS))
    assert len(missing_in_auto) == 14
    by_name = {tool.name: tool for tool in mcp_server.list_tools(include_hidden_aliases=True)}
    for name in missing_in_auto:
        assert by_name[name].output_schema is not None, name
    # 注册表查找面保持原始形态(广告面才挂契约)
    raw = {tool.name: tool for tool in _TOOLS}
    for name in missing_in_auto:
        assert raw[name].output_schema is None, f"{name} 注册表原对象被就地改写"


def test_hidden_alias_not_exposed_but_canonical_bound():
    exposed = {tool.name for tool in mcp_server.list_tools()}
    assert "search_web" not in exposed
    assert "web_search" in exposed
    for alias in _MODEL_HIDDEN_TOOL_ALIASES:
        assert alias not in exposed
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
