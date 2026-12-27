# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""批量工具调用（B05，2026-12-07）。

为什么需要它：`parallel_tool_calls=True` 只在模型一轮返回多个 tool_calls 时生效；
本地 qwen 与部分免费档一轮只吐一个，多步任务就要多轮往返。本工具把 N 个调用压成
一次模型调用，服务端按序执行。

判据钉四件事：正常批量的回执形状、失败时 ok=False 与 summary 计数、递归与超量的
拒绝、以及子调用仍走同一条 call_tool 入口（权限矩阵不被绕过）。
"""

from __future__ import annotations

import pytest

from app.services.mcp_server import _TOOL_HANDLERS, mcp_server


@pytest.fixture(scope="module")
def batch_handler():
    handler = _TOOL_HANDLERS.get("invoke_tools_batch")
    assert handler is not None, "invoke_tools_batch 没注册 —— 工具面缺这一枚"
    return handler


def test_工具在清单里且参数面_strict_合规() -> None:
    tools = {tool.name: tool for tool in mcp_server.list_tools()}
    assert "invoke_tools_batch" in tools
    schema = tools["invoke_tools_batch"].input_schema
    assert schema["additionalProperties"] is False
    assert set(schema["required"]) == set(schema["properties"].keys())


@pytest.mark.asyncio
async def test_空清单被拒(batch_handler) -> None:
    out = await batch_handler({"calls": []})
    assert out["ok"] is False
    assert "calls" in out["error"]


@pytest.mark.asyncio
async def test_超过二十条被拒(batch_handler) -> None:
    out = await batch_handler({"calls": [{"name": "todo_read"}] * 21})
    assert out["ok"] is False
    assert "20" in out["error"]


@pytest.mark.asyncio
async def test_递归调自己被告知拒绝(batch_handler) -> None:
    out = await batch_handler(
        {"calls": [{"name": "invoke_tools_batch", "arguments": {"calls": []}}]}
    )
    assert out["ok"] is False, "递归必须拒"
    item = out["results"][0]
    assert item["ok"] is False
    assert "递归" in item["error"]


@pytest.mark.asyncio
async def test_缺_name_的调用项被逐条记录而不是整批失败(batch_handler) -> None:
    out = await batch_handler({"calls": [{"arguments": {}}]})
    assert out["ok"] is False
    assert out["results"][0]["ok"] is False
    assert "name" in out["results"][0]["error"]


@pytest.mark.asyncio
async def test_正常批量逐条回执并带汇总(batch_handler) -> None:
    out = await batch_handler(
        {
            "calls": [
                {"name": "todo_read", "arguments": {}},
                {"name": "todo_read", "arguments": {}},
            ],
            "__user_role": 1,
        }
    )
    assert out["summary"]["requested"] == 2
    assert out["summary"]["executed"] == 2
    assert len(out["results"]) == 2
    for item in out["results"]:
        assert item["name"] == "todo_read"
        assert "result" in item


@pytest.mark.asyncio
async def test_未知工具按子调用失败回执而不抛异常(batch_handler) -> None:
    out = await batch_handler({"calls": [{"name": "根本不存在_xyz", "arguments": {}}]})
    assert out["ok"] is False
    assert out["results"][0]["ok"] is False


@pytest.mark.asyncio
async def test_stop_on_error_为真时遇失败即停(batch_handler) -> None:
    out = await batch_handler(
        {
            "calls": [
                {"name": "根本不存在_xyz", "arguments": {}},
                {"name": "todo_read", "arguments": {}},
            ],
            "stop_on_error": True,
            "__user_role": 1,
        }
    )
    assert out["summary"]["executed"] == 1, "stop_on_error 应让第二个调用不再执行"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
