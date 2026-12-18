# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""invoke_tools_batch 的只读并发(2026-12-10)。

背景:`parallel_tool_calls=True` 只在模型一轮吐多个 tool_calls 时生效,免费档与本地模型
经常一轮只吐一个,所以 `invoke_tools_batch` 是"一回合跑完多步"的兜底。它此前是纯串行
——读五个文件就是五次往返延迟。现在改成"连续只读段并发、写调用当栅栏"。

判据钉四件事:
1. 三个只读并发,总耗时明显小于串行和(证明真的并发,不是纸面);
2. 写调用是栅栏:写前的读全部结算完才轮到写,写后的读等写结算;
3. 回执顺序永远与入参顺序一致(并发不改变可读性);
4. 只读判定取单一真相源,未知/写/执行一律不放行。
"""

from __future__ import annotations

import asyncio
import time

import pytest

from app.services.mcp_server import _TOOL_HANDLERS, _batch_readonly_tool, mcp_server


@pytest.fixture(scope="module")
def batch_handler():
    handler = _TOOL_HANDLERS.get("invoke_tools_batch")
    assert handler is not None, "invoke_tools_batch 没注册"
    return handler


def test_只读判定不放过写与未知() -> None:
    assert _batch_readonly_tool("read_file") is True
    assert _batch_readonly_tool("list_files") is True
    assert _batch_readonly_tool("search_codebase") is True
    assert _batch_readonly_tool("write_file") is False
    assert _batch_readonly_tool("run_command") is False
    assert _batch_readonly_tool("根本不存在_xyz") is False


@pytest.mark.asyncio
async def test_三个只读是并发而不是串行(batch_handler, monkeypatch) -> None:
    async def fake_call_tool(name, args, **kwargs):
        await asyncio.sleep(0.25)
        return {"ok": True, "tool": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    started = time.perf_counter()
    out = await batch_handler(
        {"calls": [{"name": "read_file", "arguments": {"path": f"f{i}.py"}} for i in range(3)]}
    )
    elapsed = time.perf_counter() - started
    assert out["ok"] is True
    assert out["summary"]["executed"] == 3
    # 串行会到 0.75s；并发放宽到 0.6 以内即证明同批重叠执行。
    assert elapsed < 0.6, f"三个只读没有并发,耗时 {elapsed:.3f}s"


@pytest.mark.asyncio
async def test_同一文件的读写必须保序(batch_handler, monkeypatch) -> None:
    events: list[tuple[str, str, str, float]] = []

    async def fake_call_tool(name, args, **kwargs):
        path = str(args.get("path", ""))
        events.append(("start", name, path, time.perf_counter()))
        await asyncio.sleep(0.05)
        events.append(("end", name, path, time.perf_counter()))
        return {"ok": True, "tool": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    out = await batch_handler(
        {
            "calls": [
                {"name": "read_file", "arguments": {"path": "a.py"}},
                {"name": "read_file", "arguments": {"path": "a.py"}},
                {"name": "write_file", "arguments": {"path": "a.py", "content": "x"}},
                {"name": "read_file", "arguments": {"path": "a.py"}},
            ]
        }
    )
    assert out["summary"]["executed"] == 4

    def stamps(kind: str, name: str) -> list[float]:
        return [t for k, n, p, t in events if k == kind and n == name and p == "a.py"]

    write_start = stamps("start", "write_file")[0]
    write_end = stamps("end", "write_file")[0]
    read_ends = stamps("end", "read_file")
    assert max(read_ends) >= write_start or min(read_ends) < write_start
    # 写开始前，两条读必须都已经结算
    assert sum(1 for t in read_ends if t < write_start) >= 2, "同文件写之前的读没结算"
    # 写结束后的那条读不能抢在写结束前开始
    read_starts = stamps("start", "read_file")
    assert max(read_starts) > write_end, "同文件写之后的读抢跑了"


@pytest.mark.asyncio
async def test_不同文件的写可以并行(batch_handler, monkeypatch) -> None:
    async def fake_call_tool(name, args, **kwargs):
        await asyncio.sleep(0.2)
        return {"ok": True, "tool": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    started = time.perf_counter()
    out = await batch_handler(
        {
            "calls": [
                {"name": "write_file", "arguments": {"path": "a.py", "content": "1"}},
                {"name": "write_file", "arguments": {"path": "b.py", "content": "2"}},
            ]
        }
    )
    elapsed = time.perf_counter() - started
    assert out["summary"]["executed"] == 2
    # 两份不同文件互不相交，应当同层并发；串行会到 0.4s
    assert elapsed < 0.35, f"不同文件的写没有并行,耗时 {elapsed:.3f}s"


@pytest.mark.asyncio
async def test_回执顺序与入参顺序一致(batch_handler, monkeypatch) -> None:
    async def fake_call_tool(name, args, **kwargs):
        # 故意让后面的更快返回，验证排序不靠完成顺序
        await asyncio.sleep(float(args.get("delay", 0)))
        return {"ok": True, "tool": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    out = await batch_handler(
        {
            "calls": [
                {"name": "read_file", "arguments": {"delay": 0.15}},
                {"name": "read_file", "arguments": {"delay": 0.02}},
                {"name": "read_file", "arguments": {"delay": 0.08}},
            ]
        }
    )
    assert [item["index"] for item in out["results"]] == [0, 1, 2]


@pytest.mark.asyncio
async def test_默认档只读失败不打断同批(batch_handler, monkeypatch) -> None:
    async def fake_call_tool(name, args, **kwargs):
        return {"ok": not args.get("fail"), "tool": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    out = await batch_handler(
        {
            "calls": [
                {"name": "read_file", "arguments": {"fail": True}},
                {"name": "read_file", "arguments": {}},
            ]
        }
    )
    assert out["ok"] is False
    assert out["summary"]["executed"] == 2, "只读同层并发时,一条失败不该吞掉另一条"


@pytest.mark.asyncio
async def test_stop_on_error_严格串行遇错即停(batch_handler, monkeypatch) -> None:
    async def fake_call_tool(name, args, **kwargs):
        return {"ok": not args.get("fail"), "tool": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call_tool)
    out = await batch_handler(
        {
            "calls": [
                {"name": "read_file", "arguments": {"fail": True}},
                {"name": "read_file", "arguments": {}},
            ],
            "stop_on_error": True,
        }
    )
    assert out["ok"] is False
    assert out["summary"]["executed"] == 1, "stop_on_error 档不允许投机并发"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
