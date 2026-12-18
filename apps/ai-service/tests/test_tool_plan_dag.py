# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""run_tool_plan 依赖图接线测试（mock 工具执行，零网络）。"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.routers.agents import _build_run_tool_plan_tool
from app.services.mcp_server import mcp_server
from app.services.task_reasoning import PlanLedger
from app.services.tool_plan_policy import plan_write_approval


def _tool() -> object:
    by_name = {
        "list_a": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
        "list_b": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
        "list_c": SimpleNamespace(input_schema={"type": "object", "properties": {}}),
        "list_r": SimpleNamespace(
            input_schema={
                "type": "object",
                "properties": {"reason": {"type": "string"}},
                "required": ["reason"],
            }
        ),
        "update_document": SimpleNamespace(
            input_schema={
                "type": "object",
                "properties": {"path": {"type": "string"}, "content": {"type": "string"}},
                "required": ["path", "content"],
            }
        ),
    }
    return _build_run_tool_plan_tool(
        scope={"list_a", "list_b", "list_c", "list_r", "update_document"},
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


@pytest.mark.asyncio
async def test_plan_resolves_step_result_reference(monkeypatch: pytest.MonkeyPatch) -> None:
    """后一步参数可引用前一步真实回执，并自动形成依赖。"""
    calls: list[tuple[str, dict]] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append((name, args))
        if name == "list_a":
            return {"ok": True, "data": {"id": "TKT-1", "count": 2}}
        return {"ok": True, "received": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "parallel": True,
            "steps": [
                {"id": "list_a", "tool": "list_a", "arguments": {}},
                {
                    "id": "list_b",
                    "tool": "list_b",
                    "arguments": {
                        "id": "{{steps.list_a.result.data.id}}",
                        "count": "{{steps.list_a.result.data.count}}",
                    },
                },
            ],
        }
    )
    assert result["ok"] is True
    assert [name for name, _ in calls] == ["list_a", "list_b"]
    assert calls[1][1] == {"id": "TKT-1", "count": 2}
    assert result["results"][1]["ok"] is True


@pytest.mark.asyncio
async def test_plan_rejects_unresolved_reference(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        raise AssertionError("引用无法解析时不应执行")

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "steps": [
                {
                    "id": "list_b",
                    "tool": "list_b",
                    "arguments": {"id": "{{steps.missing.result.id}}"},
                }
            ]
        }
    )
    assert result["ok"] is False
    assert result["errorCode"] == "INVALID_PLAN_GRAPH"


@pytest.mark.asyncio
async def test_plan_reuses_prior_success_result(monkeypatch: pytest.MonkeyPatch) -> None:
    """跨计划引用：上一份计划成功步骤的结果可直接取用，不要求本计划重跑它。"""
    tool = _tool()
    ledger = PlanLedger()
    ledger.register([{"id": "old_list", "tool": "list_a", "arguments": {}}])
    ledger.mark(
        ok=True,
        step_id="old_list",
        tool="list_a",
        result={"data": {"id": "TKT-9"}},
    )
    tool.executor._plan_ledger_ref = ledger
    calls: list[tuple[str, dict]] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append((name, args))
        return {"ok": True, "received": args}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await tool.executor(
        {
            "steps": [
                {
                    "id": "new_read",
                    "tool": "list_r",
                    "arguments": {"reason": "{{steps.old_list.result.data.id}}"},
                }
            ]
        }
    )
    assert result["ok"] is True
    assert calls == [("list_r", {"reason": "TKT-9"})]


@pytest.mark.asyncio
async def test_plan_treats_error_code_as_failure(monkeypatch: pytest.MonkeyPatch) -> None:
    """业务回执带 errorCode 时不能记成成功（与主循环同一判据）。"""

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True, "errorCode": "NOT_FOUND", "error": "文件不存在"}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {"steps": [{"id": "list_a", "tool": "list_a", "arguments": {}}]}
    )
    assert result["ok"] is False
    assert result["results"][0]["ok"] is False
    assert result["results"][0]["error"] == "文件不存在"


@pytest.mark.asyncio
async def test_plan_runs_compensation_after_failed_dependency(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """失败补偿：前置失败仍可按 allow_failed_dependency 执行并读取 error。"""
    calls: list[tuple[str, dict]] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        if name == "list_a":
            return {"ok": False, "errorCode": "E_BOOM", "error": "炸了"}
        calls.append((name, args))
        return {"ok": True, "notified": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "fail_fast": False,
            "steps": [
                {"id": "list_a", "tool": "list_a", "arguments": {}},
                {
                    "id": "list_r",
                    "tool": "list_r",
                    "arguments": {"reason": "{{steps.list_a.error}}"},
                    "depends_on": ["list_a"],
                    "allow_failed_dependency": "true",
                },
            ],
        }
    )
    assert calls == [("list_r", {"reason": "炸了"})]
    assert result["results"][0]["ok"] is False
    assert result["results"][1]["ok"] is True
    assert result["success_count"] == 1
    assert result["failed_count"] == 1


@pytest.mark.asyncio
async def test_plan_dedupes_identical_write_steps(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """同一计划内参数等价的写步骤只执行一次，后来者回放并标记来源。"""
    calls: list[tuple[str, dict]] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append((name, args))
        return {"ok": True, "id": "DOC-1"}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    tool = _tool()
    with plan_write_approval():
        result = await tool.executor(
            {
                "parallel": True,
                "steps": [
                    {
                        "id": "w1",
                        "tool": "update_document",
                        "arguments": {"path": "a.txt", "content": "x"},
                    },
                    {
                        "id": "w2",
                        "tool": "update_document",
                        # 键序不同但参数等价，规范化后必须命中同一缓存键。
                        "arguments": {"content": "x", "path": "a.txt"},
                    },
                ],
            }
        )
    assert len(calls) == 1
    assert all(item["ok"] for item in result["results"])
    assert result["results"][1]["duplicate_skipped"] is True
    assert result["results"][1]["idempotency_replay_of"] == "w1"


@pytest.mark.asyncio
async def test_plan_dedupes_same_write_plan_across_calls(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """同一循环实例内重复提交同一写计划，第二次整单回放，不再落第二次副作用。"""
    calls: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append(name)
        return {"ok": True, "id": "DOC-1"}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    tool = _tool()
    plan = {
        "steps": [
            {
                "id": "w1",
                "tool": "update_document",
                "arguments": {"path": "a.txt", "content": "x"},
            }
        ]
    }
    with plan_write_approval():
        first = await tool.executor(plan)
        second = await tool.executor(plan)
    assert calls == ["update_document"]
    assert first["ok"] is True and second["ok"] is True
    assert second["results"][0]["duplicate_skipped"] is True


@pytest.mark.asyncio
async def test_plan_retry_replays_success_and_reruns_failed_write(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """整单失败后重提同一计划：成功写回放，失败写才重试，不重复副作用。"""
    calls: list[str] = []
    attempts = {"bad": 0}

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        content = str(args.get("content") or "")
        calls.append(content)
        if content == "bad":
            attempts["bad"] += 1
            if attempts["bad"] == 1:
                return {"ok": False, "errorCode": "E_TEMP", "error": "临时失败"}
        return {"ok": True, "id": f"DOC-{content}"}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    tool = _tool()
    plan = {
        "steps": [
            {
                "id": "w1",
                "tool": "update_document",
                "arguments": {"path": "a.txt", "content": "good"},
            },
            {
                "id": "w2",
                "tool": "update_document",
                "arguments": {"path": "b.txt", "content": "bad"},
            },
        ]
    }
    with plan_write_approval():
        first = await tool.executor(plan)
        second = await tool.executor(plan)
    assert first["ok"] is False
    assert second["ok"] is True
    assert calls == ["good", "bad", "bad"]
    assert second["results"][0]["duplicate_skipped"] is True
    assert "duplicate_skipped" not in second["results"][1]


@pytest.mark.asyncio
async def test_plan_accepts_json_string_steps(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """弱模型把数组写成 JSON 字符串时，能无损还原就不该整单失败。"""

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "steps": '[{"id":"a","tool":"list_a","arguments":"{}"}]'
        }
    )
    assert result["ok"] is True


@pytest.mark.asyncio
async def test_plan_coerces_string_boolean_flags(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """弱模型把 false 写成字符串时，不能被 python 的 bool('false') 反转成开。"""

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "parallel": "false",
            "fail_fast": "false",
            "steps": [{"id": "a", "tool": "list_a", "arguments": {}}],
        }
    )
    assert result["ok"] is True
    assert result["parallel"] is False


@pytest.mark.asyncio
async def test_plan_accepts_string_dependency(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """弱模型把单个前置写成字符串时，按一个依赖处理，不要静默丢弃。"""
    calls: list[str] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append(name)
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "parallel": True,
            "steps": [
                {"id": "a", "tool": "list_a", "arguments": {}},
                {
                    "id": "b",
                    "tool": "list_b",
                    "arguments": {},
                    "depends_on": "a",
                },
            ],
        }
    )
    assert result["ok"] is True
    assert calls == ["list_a", "list_b"]


@pytest.mark.asyncio
async def test_plan_treats_verifier_suspect_as_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """工具回执被 verifier 判 suspect 时不能因为 ok=true 就记成功。"""

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True, "_verify": {"verdict": "suspect", "reason": "证据不足"}}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {"steps": [{"id": "list_a", "tool": "list_a", "arguments": {}}]}
    )
    assert result["ok"] is False
    assert result["results"][0]["ok"] is False
    assert result["results"][0]["error"] == "证据不足"


@pytest.mark.asyncio
async def test_plan_strips_step_id_whitespace_for_dependencies(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """步骤 id 两侧空白不能在拓扑批与 by_id 之间形成两套键。"""
    calls: list[tuple[str, dict]] = []

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        calls.append((name, args))
        if name == "list_a":
            return {"ok": True, "data": {"id": "X"}}
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    result = await _tool().executor(
        {
            "steps": [
                {"id": " a ", "tool": "list_a", "arguments": {}},
                {
                    "id": "b",
                    "tool": "list_b",
                    "arguments": {"id": "{{steps.a.result.data.id}}"},
                },
            ]
        }
    )
    assert result["ok"] is True
    assert calls[1] == ("list_b", {"id": "X"})


@pytest.mark.asyncio
async def test_plan_accepts_twelve_steps_and_rejects_thirteen(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """企业长任务允许 12 步；第 13 步仍拒绝，避免计划无限膨胀。"""
    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    tool = _tool()
    twelve = {
        "steps": [
            {"id": f"s{i}", "tool": "list_a", "arguments": {}}
            for i in range(12)
        ]
    }
    thirteen = {
        "steps": [
            {"id": f"s{i}", "tool": "list_a", "arguments": {}}
            for i in range(13)
        ]
    }
    assert tool.parameters["properties"]["steps"]["maxItems"] == 12
    accepted = await tool.executor(twelve)
    assert accepted["ok"] is True
    assert accepted["count"] == 12
    rejected = await tool.executor(thirteen)
    assert rejected["ok"] is False
    assert rejected["errorCode"] == "INVALID_PLAN"
    assert "12" in rejected["error"]


@pytest.mark.asyncio
async def test_plan_returns_remaining_steps_when_budget_exhausted(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """预算耗尽时明确回执未完成步骤，下一次只补这些步骤，不从头重跑。"""
    import asyncio

    async def fake_call(name: str, args: dict, **kwargs: object) -> dict:
        if name == "list_a":
            return {"ok": True, "data": {"id": "A-1"}}
        await asyncio.sleep(1.3)
        return {"ok": True}

    monkeypatch.setattr(mcp_server, "call_tool", fake_call)
    monkeypatch.setenv("TOOL_PLAN_TIMEOUT", "0.05")
    result = await _tool().executor(
        {
            "steps": [
                {"id": "a", "tool": "list_a", "arguments": {}},
                {"id": "b", "tool": "list_b", "arguments": {}},
            ]
        }
    )
    assert result["ok"] is False
    assert result["completed_step_ids"] == ["a"]
    assert result["remaining_step_ids"] == ["b"]
    assert "只提交这些步骤" in result["resume_hint"]
    assert result["results"][1]["errorCode"] == "TOOL_PLAN_TIMEOUT"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

