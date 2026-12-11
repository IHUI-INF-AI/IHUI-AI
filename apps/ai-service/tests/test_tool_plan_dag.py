# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""run_tool_plan 依赖图接线测试（mock 工具执行，零网络）。"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.routers.agents import _build_run_tool_plan_tool
from app.services.mcp_server import mcp_server


def _tool() -> object:
    by_name = {
        "list_a": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
        "list_b": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
        "list_c": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
    }
    return _build_run_tool_plan_tool(
        scope={"list_a", "list_b", "list_c"},
        by_name=by_name,
        user_role=1,
        user_id="00000000-0000-0000-0000-000000000001",
        session_key="test-session",
    )


@pytest.mark.asyncio
async def test_dag_skips_dependent_after_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append(name)
        if name == "list_a":
            return {"ok": False, "error": "boom"}
        return {"ok": True, "data": name}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "fail_fast": False,
            "steps": [
                {"id": "list_a", "tool": "list_a", "arguments": {}},
                {"id": "list_b", "tool": "list_b", "arguments": {}, "depends_on": ["list_a"]},
                {"id": "list_c", "tool": "list_c", "arguments": {}},
            ]
        }
    )
    assert calls == ["list_a", "list_c"]
    assert result["results"][0]["ok"] is False
    assert result["results"][1]["errorCode"] == "SKIPPED_DEPENDENCY_FAILED"
    assert result["results"][2]["ok"] is True


@pytest.mark.asyncio
async def test_dag_parallel_ready_nodes(monkeypatch: pytest.MonkeyPatch) -> None:
    calls: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append(name)
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "parallel": True,
            "steps": [
                {"id": "list_a", "tool": "list_a", "arguments": {}},
                {"id": "list_b", "tool": "list_b", "arguments": {}, "depends_on": ["list_a"]},
                {"id": "list_c", "tool": "list_c", "arguments": {}, "depends_on": ["list_a"]},
            ],
        }
    )
    assert result["ok"] is True
    assert calls[0] == "list_a"
    assert sorted(calls[1:]) == ["list_b", "list_c"]


@pytest.mark.asyncio
async def test_dag_rejects_cycle(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        raise AssertionError("环计划不应执行任何工具")

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "steps": [
                {"id": "list_a", "tool": "list_a", "arguments": {}, "depends_on": ["list_b"]},
                {"id": "list_b", "tool": "list_b", "arguments": {}, "depends_on": ["list_a"]},
            ]
        }
    )
    assert result["ok"] is False
    assert result["errorCode"] == "INVALID_PLAN_GRAPH"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

