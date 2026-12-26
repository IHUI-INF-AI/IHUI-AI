# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""call_tool 必填参数预检:缺什么点名,别名不误伤,required 空不触发。

背景(2026-12-15):BFCL 200 题坏回合分析显示「漏传/拼错参数」是决策错误里
最常见的一类,此前一律进了 handler 才炸,回执只有一句异常文本,模型下一轮
只能盲试。call_tool 现在在 handler 之前按工具 schema 的 required 做一次预检,
回执点名缺项并回传完整必填清单。

两个安全阀必须钉死:
1. 别名归一 —— write_file 实测收 file_path 别名(见 _tool_write_file 头注),
   不做归一会把正确调用误判成缺 path;
2. 取不到 schema / required 为空一律放行 —— 预检不许变成新的硬门槛。
"""
from __future__ import annotations

import asyncio

import pytest

from app.services.mcp_server import MCPServer


@pytest.fixture()
def srv() -> MCPServer:
    return MCPServer()


def test_missing_required_is_rejected_with_actionable_receipt(srv: MCPServer) -> None:
    """write_file 缺 content → INVALID_ARGUMENTS,点名 content,回传必填全清单。"""

    async def run() -> dict:
        return await srv.call_tool("write_file", {"path": "x.txt"}, user_role=1)

    r = asyncio.run(run())
    assert r["ok"] is False
    assert r["errorCode"] == "INVALID_ARGUMENTS"
    assert r["missing"] == ["content"]
    assert "path" in r["required"] and "content" in r["required"]
    assert "content" in r["error"]


def test_alias_file_path_is_not_misjudged(srv: MCPServer) -> None:
    """read_file 传 file_path 别名 → 预检必须放行(不得误报缺 path)。"""

    async def run() -> dict:
        return await srv.call_tool("read_file", {"file_path": "README.md", "limit": 1}, user_role=1)

    r = asyncio.run(run())
    assert r.get("errorCode") != "INVALID_ARGUMENTS"


def test_empty_string_counts_as_missing(srv: MCPServer) -> None:
    """path 填成空串等于没填 —— 模型常这么干,必须拦。"""

    async def run() -> dict:
        return await srv.call_tool("read_file", {"path": ""}, user_role=1)

    r = asyncio.run(run())
    assert r.get("errorCode") == "INVALID_ARGUMENTS"
    assert r["missing"] == ["path"]


def test_tool_without_required_never_triggers(srv: MCPServer) -> None:
    """git_operations 的 required 为空 → 预检不触发(行为与改造前一致)。"""

    async def run() -> dict:
        return await srv.call_tool("git_operations", {"action": "status"}, user_role=1)

    r = asyncio.run(run())
    assert r.get("errorCode") != "INVALID_ARGUMENTS"


def test_complete_args_pass_precheck(srv: MCPServer) -> None:
    """参数齐全的正常调用不得被预检拦下。"""

    async def run() -> dict:
        return await srv.call_tool("todo_write", {"todos": []}, user_role=1)

    r = asyncio.run(run())
    assert r.get("errorCode") != "INVALID_ARGUMENTS"


def test_strict_optional_nullable_fields_do_not_block_precheck() -> None:
    """strict 档把可选参数写成 nullable 并加入 required，缺失时预检不得误杀。

    外部桥接工具注册时会走 strictify：api_endpoints_search 的 method/limit 就是
    [原类型, "null"] + required；总管只传 query 时必须放行。
    """
    from app.services.mcp_server import (
        MCPTool,
        register_external_tool,
        unregister_external_tools,
    )

    name = "_test_optional_nullable_tool"
    captured: dict[str, object] = {}

    async def handler(arguments: dict) -> dict:
        captured.update(arguments)
        return {"ok": True}

    tool = MCPTool(
        name=name,
        description="预检回归测试工具",
        input_schema={
            "type": "object",
            "properties": {
                "query": {"type": "string"},
                "method": {"type": "string", "description": "可选"},
                "limit": {"type": "integer", "description": "可选"},
            },
            "required": ["query"],
        },
    )
    assert register_external_tool(tool, handler) is True
    try:
        r = asyncio.run(MCPServer().call_tool(name, {"query": "报税"}, user_role=1))
    finally:
        unregister_external_tools([name])
    assert r.get("ok") is True, r
    assert captured.get("query") == "报税"
    assert "method" not in captured
    assert "limit" not in captured
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
