# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""PTC 运行时工具桥（run_python.live_tools）的测试钉。

判据：
- live_tools 启动 127.0.0.1 桥，脚本执行时 ``await t.工具名(...)`` 实时回调只读工具；
- 未点名 / 写工具 / 密钥错 一律 403，不回调 call_tool；
- 调用次数到上限后 429；
- tool_calls 与 live_tools 互斥；形态不对 bad_request。
"""

from __future__ import annotations

import asyncio
import json
import re
import urllib.error
import urllib.request

import pytest

from app.services import code_exec_tool as cet

pytestmark = pytest.mark.asyncio


def _bridge_from_written(written: dict[str, str]) -> tuple[str, str]:
    source = written.get(cet.TOOL_MODULE_FILE, "")
    url = re.search(r'_BRIDGE_URL = "([^"]+)"', source)
    key = re.search(r'_BRIDGE_KEY = "([^"]+)"', source)
    assert url and key
    return url.group(1), key.group(1)


def _http_post(url: str, key: str, payload: dict) -> tuple[int, dict]:
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "X-Ihui-Bridge-Key": key},
        method="POST",
    )
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    try:
        with opener.open(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read().decode("utf-8"))


def _install_live_dispatch(monkeypatch: pytest.MonkeyPatch, on_exec):
    calls: list[dict] = []
    written: dict[str, str] = {}

    async def fake_dispatch(payload: dict) -> dict:
        calls.append(dict(payload))
        action = payload.get("action")
        if action == "create":
            return {"ok": True, "sandbox_id": "sb-live"}
        if action == "write_file":
            written[payload["path"]] = payload["content"]
            return {"ok": True}
        if action == "exec":
            await on_exec(written)
            return {"ok": True, "exit_code": 0, "stdout": "ok", "stderr": ""}
        if action == "read_file":
            return {"ok": False}
        if action == "kill":
            return {"ok": True}
        return {"ok": True}

    monkeypatch.setattr(cet, "dispatch_sandbox_session", fake_dispatch)
    return calls, written


async def test_live_tools_roundtrip(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.mcp_server import mcp_server

    seen: list[tuple[str, dict]] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        seen.append((name, dict(args)))
        return {"files": ["a.txt"]}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)

    async def on_exec(written: dict[str, str]) -> None:
        url, key = _bridge_from_written(written)
        status, body = await asyncio.to_thread(
            _http_post, url, key, {"name": "list_files", "args": {"path": "."}}
        )
        assert status == 200
        assert body["ok"] is True
        assert body["result"] == {"files": ["a.txt"]}

    _calls, written = _install_live_dispatch(monkeypatch, on_exec)
    result = await cet.run_python(
        {"code": "print('x')", "live_tools": ["list_files"]}
    )
    assert result["ok"] is True
    assert result["live_tool_calls_used"] == 1
    assert result["live_tool_calls_failed"] == 0
    assert seen == [("list_files", {"path": "."})]
    source = written[cet.TOOL_MODULE_FILE]
    assert "ihui_tools" in source and "127.0.0.1" in source


async def test_live_tool_not_listed_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.mcp_server import mcp_server

    called: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        called.append(name)
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)

    async def on_exec(written: dict[str, str]) -> None:
        url, key = _bridge_from_written(written)
        status, body = await asyncio.to_thread(
            _http_post, url, key, {"name": "search_codebase", "args": {}}
        )
        assert status == 403
        assert "not allowed" in body["error"]

    _install_live_dispatch(monkeypatch, on_exec)
    result = await cet.run_python(
        {"code": "print('x')", "live_tools": ["list_files"]}
    )
    assert result["ok"] is True
    assert called == []
    assert result["live_tool_calls_used"] == 0


async def test_live_tool_write_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.mcp_server import mcp_server

    called: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        called.append(name)
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)

    async def on_exec(written: dict[str, str]) -> None:
        url, key = _bridge_from_written(written)
        status, body = await asyncio.to_thread(
            _http_post, url, key, {"name": "write_file", "args": {"path": "x", "content": "y"}}
        )
        assert status == 403
        assert "只允许只读工具" in body["error"]

    _install_live_dispatch(monkeypatch, on_exec)
    result = await cet.run_python(
        {"code": "print('x')", "live_tools": ["write_file"]}
    )
    assert result["ok"] is True
    assert called == []


async def test_live_tool_bad_key_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    async def on_exec(written: dict[str, str]) -> None:
        url, _key = _bridge_from_written(written)
        status, body = await asyncio.to_thread(
            _http_post, url, "wrong-key", {"name": "list_files", "args": {}}
        )
        assert status == 403
        assert body["error"] == "forbidden"

    _install_live_dispatch(monkeypatch, on_exec)
    result = await cet.run_python(
        {"code": "print('x')", "live_tools": ["list_files"]}
    )
    assert result["ok"] is True


async def test_live_tools_bad_shape_and_mutex(monkeypatch: pytest.MonkeyPatch) -> None:
    _install_live_dispatch(monkeypatch, lambda written: None)

    bad = await cet.run_python({"code": "print('x')", "live_tools": "list_files"})
    assert bad["ok"] is False and bad["error"] == "bad_request"

    mutex = await cet.run_python(
        {
            "code": "print('x')",
            "live_tools": ["list_files"],
            "tool_calls": [{"name": "list_files", "args": {}}],
        }
    )
    assert mutex["ok"] is False and mutex["error"] == "bad_request"


async def test_live_tool_call_limit(monkeypatch: pytest.MonkeyPatch) -> None:
    from app.services.mcp_server import mcp_server

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"files": []}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    monkeypatch.setattr(cet, "MAX_LIVE_TOOL_CALLS", 2)
    statuses: list[int] = []

    async def on_exec(written: dict[str, str]) -> None:
        url, key = _bridge_from_written(written)
        for _ in range(3):
            status, _body = await asyncio.to_thread(
                _http_post, url, key, {"name": "list_files", "args": {}}
            )
            statuses.append(status)

    _install_live_dispatch(monkeypatch, on_exec)
    result = await cet.run_python(
        {"code": "print('x')", "live_tools": ["list_files"]}
    )
    assert statuses == [200, 200, 429]
    assert result["live_tool_calls_used"] == 2


async def test_live_tool_bridge_runs_concurrent_calls_in_parallel(monkeypatch: pytest.MonkeyPatch) -> None:
    """两个并发 HTTP 回调必须同时在飞(看重叠峰值,不靠耗时阈值以免机器抖动误报)。"""
    from app.services.mcp_server import mcp_server

    active = 0
    max_active = 0

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        nonlocal active, max_active
        active += 1
        max_active = max(max_active, active)
        try:
            await asyncio.sleep(0.2)
            return {"ok": True, "name": name}
        finally:
            active -= 1

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    written_out: dict[str, str] = {}

    async def on_exec(written: dict[str, str]) -> None:
        written_out.update(written)
        url, key = _bridge_from_written(written)
        results = await asyncio.gather(
            asyncio.to_thread(_http_post, url, key, {"name": "list_files", "args": {"path": "a"}}),
            asyncio.to_thread(_http_post, url, key, {"name": "list_files", "args": {"path": "b"}}),
        )
        assert [status for status, _body in results] == [200, 200]

    _install_live_dispatch(monkeypatch, on_exec)
    result = await cet.run_python(
        {"code": "print('x')", "live_tools": ["list_files"]}
    )
    assert result["ok"] is True
    assert result["live_tool_calls_used"] == 2
    assert max_active == 2, f"并发回调被串行化,峰值同时在飞={max_active}"
    assert "asyncio.to_thread" in written_out[cet.TOOL_MODULE_FILE]