# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""PTC 桥（run_python.tool_calls 预取）的测试钉。

判据：
- 只读工具预取成功，结果写进 IHUI_TOOL_RESULTS 文件与脚本变量；
- 写工具被结构化拒绝，不调用 call_tool；
- 超过上限直接 bad_request；
- 用户脚本的 __future__ 导入仍在首部（preamble 不破坏语法）。

不连库、不派生沙箱子进程：dispatch 与 call_tool 都是注入替身。
"""

from __future__ import annotations

import json

import pytest

from app.services import code_exec_tool as cet

pytestmark = pytest.mark.asyncio


def _install_dispatch(monkeypatch: pytest.MonkeyPatch) -> list[dict]:
    calls: list[dict] = []

    async def fake_dispatch(payload: dict) -> dict:
        calls.append(dict(payload))
        action = payload.get("action")
        if action == "create":
            return {"ok": True, "sandbox_id": "sb-test"}
        if action == "write_file":
            return {"ok": True}
        if action == "exec":
            return {"ok": True, "exit_code": 0, "stdout": "ok", "stderr": ""}
        if action == "read_file":
            return {"ok": False}
        if action == "kill":
            return {"ok": True}
        return {"ok": True}

    monkeypatch.setattr(cet, "dispatch_sandbox_session", fake_dispatch)
    return calls


async def test_prefetch_readonly_injects_results(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _install_dispatch(monkeypatch)
    from app.services.mcp_server import mcp_server

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        assert name == "list_files"
        return {"files": ["a.txt", "b.txt"]}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)

    result = await cet.run_python(
        {
            "code": "print(len(IHUI_TOOL_RESULTS), IHUI_TOOL_RESULTS[0]['name'])",
            "tool_calls": [{"name": "list_files", "args": {}}],
        }
    )

    assert result["ok"] is True
    assert result["tool_calls_used"] == 1
    assert result["tool_calls_failed"] == 0

    written = {item["path"]: item["content"] for item in calls if item.get("action") == "write_file"}
    assert cet.TOOL_RESULTS_FILE in written
    payload = json.loads(written[cet.TOOL_RESULTS_FILE])
    assert payload[0]["name"] == "list_files"
    assert payload[0]["ok"] is True

    script = next(text for path, text in written.items() if path.startswith("_ihui_run_"))
    assert "IHUI_TOOL_RESULTS" in script
    assert "IHUI_TOOL_RESULTS_BY_NAME" in script
    assert script.index(cet.TOOL_RESULTS_FILE) < script.index("print(")


async def test_write_tool_rejected_without_call(monkeypatch: pytest.MonkeyPatch) -> None:
    _install_dispatch(monkeypatch)
    from app.services.mcp_server import mcp_server

    called: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        called.append(name)
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)

    result = await cet.run_python(
        {
            "code": "print('x')",
            "tool_calls": [{"name": "write_file", "args": {"path": "x", "content": "y"}}],
        }
    )

    assert result["ok"] is True
    assert result["tool_calls_used"] == 1
    assert result["tool_calls_failed"] == 1
    assert called == []


async def test_too_many_tool_calls_rejected(monkeypatch: pytest.MonkeyPatch) -> None:
    _install_dispatch(monkeypatch)
    result = await cet.run_python(
        {
            "code": "print('x')",
            "tool_calls": [{"name": "list_files", "args": {}}] * (cet.MAX_TOOL_CALLS + 1),
        }
    )
    assert result["ok"] is False
    assert result["error"] == "bad_request"
    assert str(cet.MAX_TOOL_CALLS) in result["message"]


async def test_future_import_stays_first(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _install_dispatch(monkeypatch)
    from app.services.mcp_server import mcp_server

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)

    await cet.run_python(
        {
            "code": "from __future__ import annotations\nprint(IHUI_TOOL_RESULTS)",
            "tool_calls": [{"name": "list_files", "args": {}}],
        }
    )

    written = {item["path"]: item["content"] for item in calls if item.get("action") == "write_file"}
    script = next(text for path, text in written.items() if path.startswith("_ihui_run_"))
    assert script.lstrip().startswith("from __future__ import annotations")
    assert script.index("from __future__") < script.index("IHUI_TOOL_RESULTS")


async def test_no_tool_calls_keeps_script_byte_identical(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _install_dispatch(monkeypatch)
    code = "print('plain')"
    await cet.run_python({"code": code})

    written = {item["path"]: item["content"] for item in calls if item.get("action") == "write_file"}
    script = next(text for path, text in written.items() if path.startswith("_ihui_run_"))
    assert script == code


async def test_prefetch_writes_awaitable_ihui_tools_module(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _install_dispatch(monkeypatch)
    from app.services.mcp_server import mcp_server

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"files": ["a.txt"], "path": args.get("path")}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await cet.run_python(
        {
            "code": "import ihui_tools as t\nprint('x')",
            "tool_calls": [
                {"name": "list_files", "args": {}},
                {"name": "read_file", "args": {"path": "README.md"}},
            ],
        }
    )
    assert result["ok"] is True
    written = {item["path"]: item["content"] for item in calls if item.get("action") == "write_file"}
    assert cet.TOOL_MODULE_FILE in written
    payload = json.loads(written[cet.TOOL_RESULTS_FILE])
    assert payload[0]["name"] == "list_files" and payload[0]["args"] == {}
    assert payload[1]["args"] == {"path": "README.md"}


async def test_ihui_tools_awaits_prefetched_results_in_order(tmp_path) -> None:
    import asyncio
    import importlib.util

    results = [
        {"name": "read_file", "args": {"path": "a.md"}, "ok": True, "result": {"content": "A"}},
        {"name": "read_file", "args": {"path": "b.md"}, "ok": True, "result": {"content": "B"}},
        {"name": "read_file", "args": {"path": "bad.md"}, "ok": False, "error": "boom"},
    ]
    (tmp_path / "_ihui_tool_results.json").write_text(
        json.dumps(results, ensure_ascii=False), encoding="utf-8"
    )
    mod_path = tmp_path / "ihui_tools.py"
    mod_path.write_text(cet.TOOL_MODULE_SOURCE, encoding="utf-8")
    spec = importlib.util.spec_from_file_location("ihui_tools_under_test", mod_path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)

    a = await mod.__getattr__("read_file")(path="a.md")
    b = await mod.call("read_file", {"path": "b.md"})
    assert a == {"content": "A"} and b == {"content": "B"}


async def test_ihui_tools_raises_when_call_not_prefetched(tmp_path) -> None:
    import asyncio
    import importlib.util

    (tmp_path / "_ihui_tool_results.json").write_text("[]", encoding="utf-8")
    mod_path = tmp_path / "ihui_tools.py"
    mod_path.write_text(cet.TOOL_MODULE_SOURCE, encoding="utf-8")
    spec = importlib.util.spec_from_file_location("ihui_tools_under_test2", mod_path)
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(mod)

    with pytest.raises(RuntimeError) as exc:
        await mod.call_tool("web_search", query="x")
    assert "no prefetched result" in str(exc.value)


async def test_prefetch_uses_async_boot_for_top_level_await(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = _install_dispatch(monkeypatch)
    from app.services.mcp_server import mcp_server

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"files": ["a.txt"]}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    code = "import ihui_tools as t\nprint(await t.list_files(path='.'))"
    result = await cet.run_python(
        {"code": code, "tool_calls": [{"name": "list_files", "args": {"path": "."}}]}
    )
    assert result["ok"] is True
    written = {item["path"]: item["content"] for item in calls if item.get("action") == "write_file"}
    assert cet.ASYNC_BOOT_FILE in written
    exec_calls = [item for item in calls if item.get("action") == "exec"]
    assert exec_calls
    assert cet.ASYNC_BOOT_FILE in exec_calls[-1]["command"]
    script_name = next(path for path in written if path.startswith("_ihui_run_"))
    assert script_name in exec_calls[-1]["command"]


async def test_async_boot_runs_top_level_await_script(tmp_path) -> None:
    import subprocess
    import sys

    boot = tmp_path / cet.ASYNC_BOOT_FILE
    boot.write_text(cet.ASYNC_BOOT_SOURCE, encoding="utf-8")
    script = tmp_path / "_ihui_run_await.py"
    script.write_text(
        "import asyncio\n"
        "async def work():\n"
        "    await asyncio.sleep(0.01)\n"
        "    return 21 * 2\n"
        "print('value=', await work())\n",
        encoding="utf-8",
    )
    proc = subprocess.run(
        [sys.executable, "-X", "utf8", str(boot), str(script)],
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    assert "value= 42" in proc.stdout
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
