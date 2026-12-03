# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""MCP 2026-07-28 Tasks / MRTR / subscriptions 回归。

覆盖四件事,且只断言代码真做到的行为:
1. Tasks 扩展只在客户端 ``_meta`` 显式声明时生效,未声明调用 tasks/* 回 -32021;
2. tools/call 任务增强返回 ``resultType:"task"``,任务先落库,tasks/get 能查到完整状态;
3. ask_user_question 的 MRTR 首轮返回 input_required + 签名 requestState,
   带 inputResponses 重试后返回真实答案;
4. subscriptions/listen 先 ack 再按 taskIds 推 notifications/tasks。
"""

from __future__ import annotations

import asyncio
import json
from types import SimpleNamespace
from typing import Any

import pytest

from app.routers import mcp_official
from app.services import capability_gate as cg
from app.services import mcp_tasks


TASK_EXT = "io.modelcontextprotocol/tasks"
CLIENT_CAPS = "io.modelcontextprotocol/clientCapabilities"
SUB_ID = "io.modelcontextprotocol/subscriptionId"


def _principal(sub: str = "user-1") -> cg.Principal:
    return cg.Principal(
        kind="internal",
        sub=sub,
        role=0,
        scopes=frozenset({cg.ALL_SCOPES}),
    )


def _caps(*, tasks: bool = True, elicitation: bool = False) -> dict[str, Any]:
    caps: dict[str, Any] = {}
    if tasks:
        caps["extensions"] = {TASK_EXT: {}}
    if elicitation:
        caps["elicitation"] = {}
    return {"_meta": {CLIENT_CAPS: caps}}


@pytest.fixture(autouse=True)
def _isolated_store(tmp_path, monkeypatch: pytest.MonkeyPatch):
    db = tmp_path / "mcp-tasks.sqlite3"
    monkeypatch.setenv("IHUI_MCP_TASK_DB", str(db))
    mcp_tasks.reset_task_store_for_tests(db)
    monkeypatch.setattr(
        mcp_official, "enforce_tool_access", lambda principal, name: SimpleNamespace(required_scope="test")
    )
    monkeypatch.setattr(mcp_official, "enforce_rate_limit", lambda *a, **k: lambda: None)
    yield
    mcp_tasks._store = None  # noqa: SLF001 - 测试隔离,避免连接跨用例复用


def test_task_store_roundtrip_and_owner_isolation(tmp_path) -> None:
    store = mcp_tasks.MCPTaskStore(tmp_path / "store.sqlite3")
    task = store.create(owner="u1", tool="image_generation", arguments={"prompt": "猫"})
    assert task["status"] == "working"
    assert task["taskId"]
    assert task["createdAt"] == task["lastUpdatedAt"]
    assert store.get(task["taskId"], owner="u2") is None
    assert store.complete(task["taskId"], {"content": [{"type": "text", "text": "ok"}]}) is True
    done = store.get(task["taskId"], owner="u1")
    assert done is not None
    assert done["status"] == "completed"
    assert done["result"]["content"][0]["text"] == "ok"


@pytest.mark.asyncio
async def test_tools_call_starts_task_and_tasks_get_reads_it(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_call(name: str, arguments: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        return {"ok": True, "tool": name, "value": arguments.get("prompt")}

    monkeypatch.setattr(mcp_official.mcp_server, "call_tool", fake_call)
    result = await mcp_official._handle_tools_call(
        {
            "name": "image_generation",
            "arguments": {"prompt": "一只猫"},
            **_caps(tasks=True),
        },
        principal=_principal(),
    )
    assert result["resultType"] == "task"
    task_id = result["taskId"]
    for _ in range(50):
        if mcp_tasks.get_task_store().get(task_id, owner="user-1")["status"] == "completed":
            break
        await asyncio.sleep(0.01)
    record = mcp_tasks.get_task_store().get(task_id, owner="user-1")
    assert record["status"] == "completed"
    assert record["result"]["structuredContent"]["value"] == "一只猫"

    fetched = mcp_official._handle_tasks_get(
        {"taskId": task_id, **_caps(tasks=True)}, _principal()
    )
    assert fetched["resultType"] == "complete"
    assert fetched["status"] == "completed"


def test_tasks_methods_require_client_extension() -> None:
    status, body = asyncio.run(
        mcp_official._dispatch_message(
            {"jsonrpc": "2.0", "id": 1, "method": "tasks/get", "params": {"taskId": "x"}},
            _principal(),
        )
    )
    assert status == 200
    assert body["error"]["code"] == -32021
    assert body["error"]["data"]["requiredCapabilities"]["extensions"] == {TASK_EXT: {}}


@pytest.mark.asyncio
async def test_task_ask_user_enters_input_required_and_update_completes(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def must_not_run(name: str, arguments: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        raise AssertionError("ask_user_question 任务不应在 worker 里同步等待用户")

    monkeypatch.setattr(mcp_official.mcp_server, "call_tool", must_not_run)
    first = await mcp_official._handle_tools_call(
        {
            "name": "ask_user_question",
            "arguments": {"question": "选哪个仓库?", "options": [{"label": "总仓"}]},
            **_caps(tasks=True),
        },
        principal=_principal(),
    )
    assert first["resultType"] == "task"
    task_id = first["taskId"]
    for _ in range(50):
        record = mcp_tasks.get_task_store().get(task_id, owner="user-1")
        if record["status"] == "input_required":
            break
        await asyncio.sleep(0.01)
    assert record["status"] == "input_required"
    assert record["inputRequests"]["question"]["params"]["message"] == "选哪个仓库?"

    ack = mcp_official._handle_tasks_update(
        {
            "taskId": task_id,
            "inputResponses": {"question": {"action": "accept", "content": {"answer": "总仓"}}},
            **_caps(tasks=True),
        },
        _principal(),
    )
    assert ack == {"resultType": "complete"}
    done = mcp_tasks.get_task_store().get(task_id, owner="user-1")
    assert done["status"] == "completed"
    assert done["result"]["structuredContent"] == {
        "tool": "ask_user_question",
        "ok": True,
        "answer": "总仓",
    }


@pytest.mark.asyncio
async def test_task_update_decline_completes_with_user_declined() -> None:
    first = await mcp_official._handle_tools_call(
        {
            "name": "ask_user_question",
            "arguments": {"question": "继续吗?"},
            **_caps(tasks=True),
        },
        principal=_principal(),
    )
    task_id = first["taskId"]
    for _ in range(50):
        record = mcp_tasks.get_task_store().get(task_id, owner="user-1")
        if record["status"] == "input_required":
            break
        await asyncio.sleep(0.01)
    mcp_official._handle_tasks_update(
        {
            "taskId": task_id,
            "inputResponses": {"question": {"action": "decline"}},
            **_caps(tasks=True),
        },
        _principal(),
    )
    done = mcp_tasks.get_task_store().get(task_id, owner="user-1")
    assert done["status"] == "completed"
    assert done["result"]["structuredContent"]["error"] == "USER_DECLINED"
    assert done["result"]["isError"] is True


def test_ask_user_question_is_registered_for_mcp_calls() -> None:
    """tools/list 能看到不等于 tools/call 能调:必须在能力目录里有 scope。"""
    from app.services.capability_gate import load_capability_manifest

    manifest = load_capability_manifest()
    assert manifest is not None
    assert manifest.tool_scope.get("ask_user_question") == "agents:read"


def test_tasks_update_rejects_non_input_task() -> None:
    store = mcp_tasks.get_task_store()
    task = store.create(owner="user-1", tool="image_generation", arguments={})
    with pytest.raises(ValueError, match="不在等待输入"):
        mcp_official._handle_tasks_update(
            {"taskId": task["taskId"], **_caps(tasks=True)}, _principal()
        )


@pytest.mark.asyncio
async def test_mrtr_ask_user_roundtrip() -> None:
    arguments = {
        "question": "选哪个仓库?",
        "options": [{"label": "总仓"}, {"label": "分仓"}],
    }
    first = await mcp_official._handle_tools_call(
        {"name": "ask_user_question", "arguments": arguments, **_caps(tasks=True, elicitation=True)},
        principal=_principal(),
    )
    assert first["resultType"] == "input_required"
    assert first["inputRequests"]["question"]["method"] == "elicitation/create"
    assert first["requestState"]
    retry = await mcp_official._handle_tools_call(
        {
            "name": "ask_user_question",
            "arguments": arguments,
            "requestState": first["requestState"],
            "inputResponses": {"question": {"action": "accept", "content": {"answer": "总仓"}}},
            **_caps(tasks=True, elicitation=True),
        },
        principal=_principal(),
    )
    assert retry["isError"] is False
    assert retry["structuredContent"]["ok"] is True
    assert retry["structuredContent"]["answer"] == "总仓"


@pytest.mark.asyncio
async def test_mrtr_rejects_tampered_request_state() -> None:
    arguments = {"question": "继续吗?", "options": []}
    with pytest.raises(ValueError, match="requestState"):
        await mcp_official._handle_tools_call(
            {
                "name": "ask_user_question",
                "arguments": arguments,
                "requestState": "tampered.state",
                "inputResponses": {"question": {"action": "accept", "content": {"answer": "是"}}},
                **_caps(tasks=True, elicitation=True),
            },
            principal=_principal(),
        )


@pytest.mark.asyncio
async def test_subscriptions_listen_acks_and_pushes_task() -> None:
    store = mcp_tasks.get_task_store()
    task = store.create(owner="user-1", tool="image_generation", arguments={})
    params = {
        "notifications": {"taskIds": [task["taskId"], "not-mine"]},
        **_caps(tasks=True),
    }
    ack = mcp_official._subscription_ack(params, _principal(), subscription_id="sub-1")
    assert ack == {"taskIds": [task["taskId"]]}

    stream = mcp_official._subscriptions_stream(
        params, _principal(), subscription_id="sub-1", ack=ack
    )
    ack_frame = json.loads((await anext(stream)).split("data: ", 1)[1])
    assert ack_frame["method"] == "notifications/subscriptions/acknowledged"
    assert ack_frame["params"]["_meta"][SUB_ID] == "sub-1"
    assert ack_frame["params"]["notifications"] == {"taskIds": [task["taskId"]]}

    task_frame = json.loads((await anext(stream)).split("data: ", 1)[1])
    assert task_frame["method"] == "notifications/tasks"
    assert task_frame["params"]["taskId"] == task["taskId"]
    await stream.aclose()


def test_subscription_requires_tasks_extension() -> None:
    with pytest.raises(mcp_official.MissingClientCapability):
        mcp_official._subscription_ack(
            {"notifications": {"taskIds": ["x"]}}, _principal(), subscription_id="sub-1"
        )


def test_tasks_cancel_marks_cancelled() -> None:
    store = mcp_tasks.get_task_store()
    task = store.create(owner="user-1", tool="image_generation", arguments={})
    result = mcp_official._handle_tasks_cancel(
        {"taskId": task["taskId"], **_caps(tasks=True)}, _principal()
    )
    assert result == {"resultType": "complete"}
    assert store.get(task["taskId"], owner="user-1")["status"] == "cancelled"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
