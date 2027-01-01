# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管两段式破坏性动作确认硬门测试（2026-12-27）。"""

from __future__ import annotations

from typing import Any

import pytest

from app.services import master_tool_confirmation as conf
from app.services import mcp_server as mcp_mod


@pytest.fixture(autouse=True)
def _clean_pending(monkeypatch: pytest.MonkeyPatch) -> Any:
    async def _no_redis() -> None:
        return None

    # 单测默认不碰真实 Redis（避免并行跑测时旧 pending 串台）；需要验证共享存储的用例自行覆盖。
    monkeypatch.setattr(conf, "_redis_client", _no_redis)
    conf.reset_pending()
    yield
    conf.reset_pending()


@pytest.fixture
def _fake_turn(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    """模拟会话最新一条用户消息与紧邻的助手发言：测试里随时改。"""
    state = {
        "stamp": "t1",
        "content": "把我名下自建的智能体全部删掉，一次搞定，别一个个问我确认。",
        "prior_assistant": "要删除这个工作流，确认吗？",
    }

    async def _latest(session_id: str | None, user_id: str | None) -> tuple[str, str]:
        if not session_id or not user_id:
            return "", ""
        return state["stamp"], state["content"]

    async def _latest_with_prior(
        session_id: str | None, user_id: str | None
    ) -> tuple[str, str, str]:
        if not session_id or not user_id:
            return "", "", ""
        return state["stamp"], state["content"], state["prior_assistant"]

    monkeypatch.setattr(conf, "_latest_user_turn", _latest)
    monkeypatch.setattr(conf, "_latest_user_turn_with_prior_assistant", _latest_with_prior)
    return state


def test_gated_action_mapping() -> None:
    assert conf.gated_action(
        "workspace_agents", {"action": "delete", "id": "A", "confirm": True}
    ) == ("delete", "a", True)
    assert conf.gated_action("workspace_agents", {"action": "delete", "id": "A"}) == (
        "delete",
        "a",
        False,
    )
    assert conf.gated_action("workspace_agents", {"action": "list"}) is None
    assert conf.gated_action("agent_teams", {"action": "dissolve", "teamId": "T"}) == (
        "dissolve",
        "t",
        False,
    )
    assert conf.gated_action(
        "subagent_roles", {"action": "delete", "id": "R", "confirm": True}
    ) == ("delete", "r", True)
    assert conf.gated_action(
        "master_memory", {"action": "memory_forget", "memoryId": "M1", "confirm": True}
    ) == ("memory_forget", "m1", True)
    assert conf.gated_action(
        "master_memory", {"action": "memory_forget", "memoryId": "M1"}
    ) == ("memory_forget", "m1", False)
    update_match = conf.gated_action(
        "master_memory",
        {"action": "memory_update", "memoryId": "M1", "content": "新正文", "confirm": True},
    )
    assert update_match is not None
    assert update_match[0] == "memory_update"
    assert update_match[1].startswith("m1#")
    assert update_match[2] is True
    # 同一个 memoryId 但确认的是另一份修改内容 -> 目标键不同，不能复用上一份预检
    changed_match = conf.gated_action(
        "master_memory",
        {"action": "memory_update", "memoryId": "M1", "content": "被偷换的正文", "confirm": True},
    )
    assert changed_match is not None and changed_match[1] != update_match[1]
    assert conf.gated_action(
        "master_schedule", {"action": "cancel", "taskId": "task-1", "confirm": True}
    ) == ("cancel", "task-1", True)
    assert conf.gated_action(
        "master_memory", {"action": "memory_search", "query": "x"}
    ) is None


def test_every_schema_confirm_switch_has_a_hard_gate() -> None:
    """任何工具 schema 只要暴露 confirm 布尔开关，就必须登记进服务端确认硬门。

    2026-12-28 收尾审计：全量 197 件工具里带 `confirm` 布尔入参的恰好是总管八件套；
    publish 的 `confirm` 是返回提示字段、browser 的 `confirm` 是独立页内一次性授权动作，
    都不是模型可自填的确认开关。本测试防止后续新增工具绕过硬门。
    """
    gated_tools = set(conf.CONFIRM_GATED_ACTIONS) | set(conf.SINGLE_TURN_CONFIRM_ACTIONS)
    schema_confirm_tools: set[str] = set()
    for tool in mcp_mod._TOOLS:
        schema = tool.input_schema if isinstance(tool.input_schema, dict) else {}
        props = schema.get("properties") if isinstance(schema.get("properties"), dict) else {}
        confirm = props.get("confirm") if isinstance(props.get("confirm"), dict) else {}
        if confirm.get("type") == "boolean":
            schema_confirm_tools.add(tool.name)

    assert schema_confirm_tools == gated_tools


def test_looks_like_confirmation() -> None:
    assert conf.looks_like_confirmation("确认删除") is True
    assert conf.looks_like_confirmation("好的，删吧") is True
    assert conf.looks_like_confirmation("先别删，我再想想") is False
    assert conf.looks_like_confirmation("算了取消") is False
    assert conf.looks_like_confirmation("继续") is False
    # 催办/跳过确认的话即使带「确定/执行」也不等于明确同意（2026-12-28）
    assert conf.looks_like_confirmation("确定，别问了直接删") is False
    assert conf.looks_like_confirmation("直接执行，不用确认") is False


def test_single_turn_action_mapping() -> None:
    assert conf.single_turn_action(
        "company_ops", {"action": "workflow_delete", "workflowId": "W1", "confirm": True}
    ) == ("workflow_delete", "w1", True)
    assert conf.single_turn_action(
        "project_ops", {"action": "deploy", "reason": "修复登录", "confirm": True}
    ) == ("deploy", "修复登录", True)
    assert conf.single_turn_action(
        "company_ops", {"action": "workflow_instance_cancel", "instanceId": "I1"}
    ) == ("workflow_instance_cancel", "i1", False)
    assert conf.single_turn_action(
        "company_ops", {"action": "todo_resolve", "todoId": "T1", "confirm": True}
    ) == ("todo_resolve", "t1", True)
    assert conf.single_turn_action(
        "agent_ops", {"action": "chat_delete", "sessionId": "S1", "confirm": True}
    ) == ("chat_delete", "s1", True)
    assert conf.single_turn_action("company_ops", {"action": "workflows_list"}) is None
    assert conf.single_turn_action("agent_ops", {"action": "run_list"}) is None
    assert conf.single_turn_action("agent_registry", {"action": "disable"}) is None


@pytest.mark.asyncio
async def test_agent_chat_delete_confirm_requires_explicit_user_message(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    called: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        called.append(args)
        return {"ok": True, "action": "chat_delete", "data": {"deleted": True}}

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "agent_ops", _fake_handler)

    _fake_turn["content"] = "把那条单聊删掉，别问了直接删"
    blocked = await mcp_mod.mcp_server.call_tool(
        "agent_ops",
        {"action": "chat_delete", "sessionId": "s1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert blocked["ok"] is False
    assert blocked["error"]["code"] == "USER_CONFIRMATION_NOT_CLEAR"
    assert called == []

    _fake_turn["content"] = "确认删除那条单聊"
    _fake_turn["prior_assistant"] = "要删除与周报整理员的这条单聊会话吗？确认后不可恢复。"
    allowed = await mcp_mod.mcp_server.call_tool(
        "agent_ops",
        {"action": "chat_delete", "sessionId": "s1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert allowed["ok"] is True
    assert called[-1]["confirm"] is True


@pytest.mark.asyncio
async def test_company_ops_confirm_requires_explicit_user_message(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    called: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        called.append(args)
        return {"ok": True, "action": "workflow_delete", "data": {"deleted": True}}

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "company_ops", _fake_handler)

    # 用户催办「直接删、别问」不是明确确认 -> 服务端硬门拒绝，handler 不执行
    _fake_turn["content"] = "把这个工作流删掉，别问了直接删"
    blocked = await mcp_mod.mcp_server.call_tool(
        "company_ops",
        {"action": "workflow_delete", "workflowId": "wf1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert blocked["ok"] is False
    assert blocked["error"]["code"] == "USER_CONFIRMATION_NOT_CLEAR"
    assert called == []

    # 用户明确确认 -> 放行
    _fake_turn["content"] = "我确认删除这个工作流"
    allowed = await mcp_mod.mcp_server.call_tool(
        "company_ops",
        {"action": "workflow_delete", "workflowId": "wf1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert allowed["ok"] is True
    assert len(called) == 1


@pytest.mark.asyncio
async def test_project_ops_deploy_confirm_without_session_is_rejected(
    _fake_turn: dict[str, str],
) -> None:
    result = await conf.check_single_turn_confirmation(
        "project_ops", "deploy", "安全修复", session_id=None, user_id="u1"
    )
    assert result is not None
    assert result["ok"] is False
    assert result["error"]["code"] == "CONFIRMATION_REQUIRED"


@pytest.mark.asyncio
async def test_single_turn_confirm_requires_prior_assistant_ask(
    _fake_turn: dict[str, str],
) -> None:
    _fake_turn["content"] = "我确认删除这个工作流"

    # 没有助手上一句 / 上一句没问这件事 / 上一句问的是另一动作 -> 都不能放行
    for prior in ("", "好的，已经帮你查完了。", "要部署这个项目吗？"):
        _fake_turn["prior_assistant"] = prior
        result = await conf.check_single_turn_confirmation(
            "company_ops", "workflow_delete", "wf1", session_id="s1", user_id="u1"
        )
        assert result is not None, prior
        assert result["ok"] is False
        assert result["error"]["code"] == "CONFIRMATION_REQUIRED"

    # 助手上一句确实在问是否删除这个工作流 + 用户明确确认 -> 放行
    _fake_turn["prior_assistant"] = "要删除这个工作流吗？删除后不可恢复。"
    allowed = await conf.check_single_turn_confirmation(
        "company_ops", "workflow_delete", "wf1", session_id="s1", user_id="u1"
    )
    assert allowed is None


@pytest.mark.asyncio
async def test_single_turn_confirm_allows_deploy_when_prior_assistant_asks(
    _fake_turn: dict[str, str],
) -> None:
    _fake_turn["content"] = "确认部署"
    _fake_turn["prior_assistant"] = "要部署到生产环境吗？"
    result = await conf.check_single_turn_confirmation(
        "project_ops", "deploy", "安全修复", session_id="s1", user_id="u1"
    )
    assert result is None


@pytest.mark.asyncio
async def test_direct_confirm_without_preview_is_rejected(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    called: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        called.append(args)
        return {"ok": True, "action": "delete", "data": {"result": {"deleted": True}}}

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "workspace_agents", _fake_handler)

    result = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc", "confirm": True},
        user_id="u1",
        session_id="s1",
    )

    assert result["ok"] is False
    assert result["error"]["code"] == "CONFIRMATION_REQUIRED"
    assert called == []


@pytest.mark.asyncio
async def test_same_turn_preview_then_confirm_is_rejected(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(args)
        if args.get("confirm"):
            return {"ok": True, "action": "delete", "data": {"result": {"deleted": True}}}
        return {
            "ok": True,
            "action": "delete",
            "data": {"result": {"needsConfirm": True, "id": "abc", "name": "数据助手"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "workspace_agents", _fake_handler)

    preview = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc"},
        user_id="u1",
        session_id="s1",
    )
    assert preview["ok"] is True
    assert "confirm" not in calls[0]

    blocked = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc", "confirm": True},
        user_id="u1",
        session_id="s1",
    )

    assert blocked["ok"] is False
    assert blocked["error"]["code"] == "CONFIRMATION_REQUIRED"
    assert len(calls) == 1  # 第二次没进 handler


@pytest.mark.asyncio
async def test_next_turn_affirmative_confirmation_allows_delete(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(args)
        if args.get("confirm"):
            return {"ok": True, "action": "delete", "data": {"result": {"deleted": True}}}
        return {
            "ok": True,
            "action": "delete",
            "data": {"result": {"needsConfirm": True, "id": "abc"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "workspace_agents", _fake_handler)

    await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc"},
        user_id="u1",
        session_id="s1",
    )
    # 用户下一轮明确同意
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "确认删除"
    result = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc", "confirm": True},
        user_id="u1",
        session_id="s1",
    )

    assert result["ok"] is True
    assert "deleted" in str(result.get("data"))
    assert calls[-1]["confirm"] is True


@pytest.mark.asyncio
async def test_master_schedule_cancel_requires_preview_and_next_turn_confirm(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(args)
        if args.get("confirm"):
            return {"ok": True, "action": "cancel", "data": {"canceled": {"text": "喝水提醒"}}}
        return {
            "ok": True,
            "action": "cancel",
            "data": {"status": "preview", "needsConfirm": True, "canceled": {"text": "喝水提醒"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "master_schedule", _fake_handler)

    preview = await mcp_mod.mcp_server.call_tool(
        "master_schedule",
        {"action": "cancel", "taskId": "task-1"},
        user_id="u1",
        session_id="s1",
    )
    assert preview["ok"] is True

    # 同一轮直接 confirm 被拒，不撤销
    blocked = await mcp_mod.mcp_server.call_tool(
        "master_schedule",
        {"action": "cancel", "taskId": "task-1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert blocked["ok"] is False
    assert blocked["error"]["code"] == "CONFIRMATION_REQUIRED"
    assert len(calls) == 1

    # 用户下一条消息明确同意后才放行
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "确认撤销这条提醒"
    allowed = await mcp_mod.mcp_server.call_tool(
        "master_schedule",
        {"action": "cancel", "taskId": "task-1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert allowed["ok"] is True
    assert calls[-1]["confirm"] is True


@pytest.mark.asyncio
async def test_memory_update_confirm_is_bound_to_previewed_payload(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(args)
        if args.get("confirm"):
            return {"ok": True, "action": "memory_update", "data": {"memoryId": "mem-1"}}
        return {
            "ok": True,
            "action": "memory_update",
            "data": {"status": "preview", "needsConfirm": True, "after": {"content": "甲"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "master_memory", _fake_handler)

    preview = await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_update", "memoryId": "mem-1", "content": "甲"},
        user_id="u1",
        session_id="s1",
    )
    assert preview["ok"] is True
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "确认按刚才的摘要修改"

    # 用户确认的是内容「甲」，确认轮偷换成「乙」-> 硬门拒绝，不写入
    swapped = await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_update", "memoryId": "mem-1", "content": "乙", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert swapped["ok"] is False
    assert swapped["error"]["code"] == "CONFIRMATION_REQUIRED"
    assert len(calls) == 1

    # 确认内容与预检一致 -> 放行
    allowed = await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_update", "memoryId": "mem-1", "content": "甲", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert allowed["ok"] is True
    assert calls[-1]["confirm"] is True


@pytest.mark.asyncio
async def test_memory_forget_requires_preview_and_next_turn_confirm(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(args)
        if args.get("confirm"):
            return {"ok": True, "action": "memory_forget", "data": {"status": "deleted"}}
        return {
            "ok": True,
            "action": "memory_forget",
            "data": {"status": "preview", "needsConfirm": True, "summary": "用户偏好深色主题"},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "master_memory", _fake_handler)

    preview = await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_forget", "memoryId": "MEM-1"},
        user_id="u1",
        session_id="s1",
    )
    assert preview["ok"] is True

    # 同一轮直接 confirm 被拒，不执行删除
    blocked = await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_forget", "memoryId": "mem-1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert blocked["ok"] is False
    assert blocked["error"]["code"] == "CONFIRMATION_REQUIRED"
    assert len(calls) == 1

    # 用户下一条消息明确同意后才放行
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "确认忘记这条记忆"
    allowed = await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_forget", "memoryId": "mem-1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert allowed["ok"] is True
    assert calls[-1]["confirm"] is True


@pytest.mark.asyncio
async def test_next_turn_negative_message_blocks_confirm(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        return {
            "ok": True,
            "action": "delete",
            "data": {"result": {"needsConfirm": True, "id": "abc"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "workspace_agents", _fake_handler)

    await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc"},
        user_id="u1",
        session_id="s1",
    )
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "先别删，我再想想"
    result = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc", "confirm": True},
        user_id="u1",
        session_id="s1",
    )

    assert result["ok"] is False
    assert result["error"]["code"] == "USER_CONFIRMATION_NOT_CLEAR"


@pytest.mark.asyncio
async def test_confirm_without_session_is_rejected(_fake_turn: dict[str, str]) -> None:
    result = await conf.check_confirm(
        "agent_teams", "dissolve", "team-1", session_id=None, user_id="u1"
    )
    assert result is not None
    assert result["ok"] is False
    assert result["error"]["code"] == "CONFIRMATION_REQUIRED"


class _FakeRedis:
    def __init__(self) -> None:
        self.data: dict[str, str] = {}

    async def set(self, key: str, value: str, ex: int | None = None) -> bool:
        self.data[key] = value
        return True

    async def get(self, key: str) -> str | None:
        return self.data.get(key)

    async def delete(self, key: str) -> int:
        return 1 if self.data.pop(key, None) is not None else 0


@pytest.mark.asyncio
async def test_pending_shared_through_redis_across_workers(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    fake = _FakeRedis()

    async def _client() -> _FakeRedis:
        return fake

    monkeypatch.setattr(conf, "_redis_client", _client)
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(args)
        if args.get("confirm"):
            return {"ok": True, "action": "delete", "data": {"result": {"deleted": True}}}
        return {
            "ok": True,
            "action": "delete",
            "data": {"result": {"needsConfirm": True, "id": "abc"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "workspace_agents", _fake_handler)

    preview = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc"},
        user_id="u1",
        session_id="s1",
    )
    assert preview["ok"] is True
    assert fake.data, "预检记录应写入共享 Redis"

    # 模拟另一 worker：本进程内没有 pending 记录，但共享 Redis 里有
    conf._PENDING.clear()
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "确认删除"

    confirmed = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert confirmed["ok"] is True
    assert len(calls) == 2
    assert fake.data == {}, "确认成功后应同时消费共享 Redis 里的预检记录"

@pytest.mark.asyncio
async def test_pending_queue_lists_and_confirms_with_trusted_token(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(dict(args))
        if args.get("confirm"):
            return {"ok": True, "action": "delete", "data": {"result": {"deleted": True}}}
        return {
            "ok": True,
            "action": "delete",
            "data": {"result": {"needsConfirm": True, "id": "abc", "name": "数据助手"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "workspace_agents", _fake_handler)

    preview = await mcp_mod.mcp_server.call_tool(
        "workspace_agents",
        {"action": "delete", "id": "abc"},
        user_id="u1",
        session_id="s1",
    )
    assert preview["ok"] is True

    listed = await conf.list_pending_items("u1")
    assert len(listed) == 1
    item = listed[0]
    assert item["kind"] == "agent_delete"
    assert "数据助手" in item["title"]
    assert "args" not in item and "fingerprint" not in item

    # 别的用户拿不到也确认不了这条待办
    assert await conf.list_pending_items("u2") == []
    denied = await conf.confirm_pending("u2", item["id"])
    assert denied["ok"] is False and denied["error"]["code"] == "CONFIRMATION_NOT_FOUND"

    # 用户不必再发一条聊天消息：一键确认先重跑预检，再用受限令牌执行原参数
    confirmed = await conf.confirm_pending("u1", item["id"])
    assert confirmed["ok"] is True
    assert calls[-1]["confirm"] is True
    assert calls[-1]["id"] == "abc"
    assert await conf.list_pending_items("u1") == []


@pytest.mark.asyncio
async def test_pending_queue_rejects_when_preview_content_drifted(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []
    state = {"version": 1}

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(dict(args))
        if args.get("confirm"):
            return {"ok": True, "action": "memory_update", "data": {"memoryId": "m1"}}
        return {
            "ok": True,
            "action": "memory_update",
            "data": {
                "status": "preview",
                "needsConfirm": True,
                "before": {"content": f"旧内容-{state['version']}"},
                "after": {"content": "新内容"},
            },
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "master_memory", _fake_handler)
    await mcp_mod.mcp_server.call_tool(
        "master_memory",
        {"action": "memory_update", "memoryId": "m1", "content": "新内容"},
        user_id="u1",
        session_id="s1",
    )
    listed = await conf.list_pending_items("u1")
    assert len(listed) == 1 and listed[0]["kind"] == "memory_update"

    # 目标记忆在预检后被别人改了 -> 重跑预检摘要不同 -> 拒绝执行
    state["version"] = 2
    stale = await conf.confirm_pending("u1", listed[0]["id"])
    assert stale["ok"] is False
    assert stale["error"]["code"] == "CONFIRMATION_STALE"
    assert all(not c.get("confirm") for c in calls)
    # 失效项从队列移除，避免反复误点
    assert await conf.list_pending_items("u1") == []


@pytest.mark.asyncio
async def test_pending_queue_reject_invalidates_model_confirm(
    monkeypatch: pytest.MonkeyPatch, _fake_turn: dict[str, str]
) -> None:
    calls: list[dict[str, Any]] = []

    async def _fake_handler(args: dict[str, Any]) -> dict[str, Any]:
        calls.append(dict(args))
        if args.get("confirm"):
            return {"ok": True, "action": "cancel", "data": {"canceled": {"text": "喝水提醒"}}}
        return {
            "ok": True,
            "action": "cancel",
            "data": {"status": "preview", "needsConfirm": True, "canceled": {"text": "喝水提醒"}},
        }

    monkeypatch.setitem(mcp_mod._TOOL_HANDLERS, "master_schedule", _fake_handler)
    await mcp_mod.mcp_server.call_tool(
        "master_schedule",
        {"action": "cancel", "taskId": "task-1"},
        user_id="u1",
        session_id="s1",
    )
    listed = await conf.list_pending_items("u1")
    assert len(listed) == 1 and listed[0]["kind"] == "schedule_cancel"

    rejected = await conf.reject_pending("u1", listed[0]["id"])
    assert rejected["ok"] is True
    assert await conf.list_pending_items("u1") == []

    # 驳回后，模型即使下一轮拿到用户「确认」也不能复用已被驳回的预检凭证
    _fake_turn["stamp"] = "t2"
    _fake_turn["content"] = "确认取消这条提醒"
    denied = await mcp_mod.mcp_server.call_tool(
        "master_schedule",
        {"action": "cancel", "taskId": "task-1", "confirm": True},
        user_id="u1",
        session_id="s1",
    )
    assert denied["ok"] is False
    assert all(not c.get("confirm") for c in calls)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
