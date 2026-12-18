# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""后台命令与增量输出（2026-12-07，补 cc-monitor 那一格）。

判据钉五件事：两道工具都在清单且 strict 合规、白名单与危险模式拒绝、真跑能读回输出、
偏移量续读不重复、以及未知 bg_id 如实报 not_found。
"""

from __future__ import annotations

import asyncio

import pytest

from app.services.mcp_server import _TOOL_HANDLERS, mcp_server


@pytest.fixture(scope="module")
def start_bg():
    handler = _TOOL_HANDLERS.get("run_command_background")
    assert handler is not None, "run_command_background 没注册"
    return handler


@pytest.fixture(scope="module")
def read_bg():
    handler = _TOOL_HANDLERS.get("bg_command_output")
    assert handler is not None, "bg_command_output 没注册"
    return handler


def test_两枚工具在清单且_strict_合规() -> None:
    tools = {tool.name: tool for tool in mcp_server.list_tools()}
    for name in ("run_command_background", "bg_command_output"):
        assert name in tools, f"{name} 不在清单"
        schema = tools[name].input_schema
        assert schema["additionalProperties"] is False
        assert set(schema["required"]) == set(schema["properties"].keys())


@pytest.mark.asyncio
async def test_白名单外的命令被拒(start_bg) -> None:
    out = await start_bg({"command": "curl http://example.com"})
    assert out["ok"] is False
    assert ("白名单" in out["message"]) or ("禁止模式" in out["message"])


@pytest.mark.asyncio
async def test_危险命令被拒(start_bg) -> None:
    out = await start_bg({"command": "rm -rf /"})
    assert out["ok"] is False


@pytest.mark.asyncio
async def test_空命令被拒(start_bg) -> None:
    out = await start_bg({"command": "   "})
    assert out["ok"] is False


@pytest.mark.asyncio
async def test_真跑一条并读回输出(start_bg, read_bg) -> None:
    started = await start_bg({"command": "echo bg-hello", "timeout": 30})
    assert started["ok"] is True, started
    bg_id = started["bg_id"]
    await asyncio.sleep(1.2)
    out = await read_bg({"bg_id": bg_id})
    assert out["ok"] is True
    assert "bg-hello" in out["content"]
    assert out["exit_code"] == 0
    assert out["running"] is False


@pytest.mark.asyncio
async def test_偏移量续读不重复(start_bg, read_bg) -> None:
    started = await start_bg({"command": "echo first", "timeout": 30})
    bg_id = started["bg_id"]
    await asyncio.sleep(1.2)
    first = await read_bg({"bg_id": bg_id, "offset": 0})
    assert first["content"]
    second = await read_bg({"bg_id": bg_id, "offset": first["next_offset"]})
    assert second["ok"] is True
    assert second["content"] == "", "从 next_offset 续读不该再拿到旧内容"
    assert second["next_offset"] == first["next_offset"]


@pytest.mark.asyncio
async def test_不传_bg_id_列全部(start_bg, read_bg) -> None:
    await start_bg({"command": "echo listed", "timeout": 30})
    listed = await read_bg({})
    assert listed["ok"] is True
    assert listed["total"] >= 1


@pytest.mark.asyncio
async def test_未知_bg_id_报_not_found(read_bg) -> None:
    out = await read_bg({"bg_id": "bgc-不存在"})
    assert out["ok"] is False
    assert out["error"] == "not_found"


@pytest.mark.asyncio
async def test_kill_能杀掉(start_bg) -> None:
    from app.services.bg_commands import kill

    started = await start_bg({"command": "python -c \"while True: pass\"", "timeout": 120})
    assert started["ok"] is True, started
    out = await kill({"bg_id": started["bg_id"]})
    assert out["ok"] is True
    assert out["killed"] is True
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
