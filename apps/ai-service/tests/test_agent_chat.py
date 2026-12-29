# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""单智能体单聊（agent_chat）：人格拼装、会话前缀、出口不冒充总管。

这三个点都是"客户端不能改、只由服务端定"的语义，测的是语义本身，
不是某一段字符串的排版。
"""

from __future__ import annotations

from typing import Any

import pytest
from starlette.requests import Request

from app.api.v1 import agent_chat as agent_chat_module
from app.api.v1.agent_chat import (
    AGENT_SESSION_PREFIX,
    AgentChatRequest,
    _build_agent_system_prompt,
    _finalize_agent_data,
    _resolve_agent_model,
    agent_session_id,
)


def test_system_prompt_keeps_definition_persona_and_adds_boundary() -> None:
    prompt = _build_agent_system_prompt(
        {"id": "d1", "name": "reviewer", "displayName": "代码审查", "systemPrompt": "你只做审查。"}
    )
    assert prompt.startswith("你只做审查。")
    # 边界必须同时说清"能动手"和"四类不归你"：只说不做会退化成聊天框，
    # 只说能做则下属会去碰注册表与派单（2026-12-04 李总定的口径）。
    assert "不是总管" in prompt
    assert "可以直接动手干活" in prompt
    assert "改/建/停/删智能体" in prompt
    assert "给别的智能体派活" in prompt
    assert "对外发布" in prompt
    assert "动钱与人事台账" in prompt
    assert "代码审查" in prompt


def test_system_prompt_falls_back_to_description_without_inventing() -> None:
    prompt = _build_agent_system_prompt(
        {"id": "d2", "name": "helper", "displayName": "小助手", "description": "专门整理会议记录。"}
    )
    assert "小助手" in prompt
    assert "专门整理会议记录。" in prompt
    # 定义没写提示词时不许凭空补专长
    assert "你是「小助手」。" in prompt


def test_agent_chat_request_accepts_optional_custom_instructions() -> None:
    plain = AgentChatRequest(message="你好")
    assert plain.custom_instructions is None
    with_instructions = AgentChatRequest(
        message="你好", custom_instructions="<<<CUSTOM_INSTRUCTIONS\n先给结论\nCUSTOM_INSTRUCTIONS>>>"
    )
    assert with_instructions.custom_instructions.startswith("<<<CUSTOM_INSTRUCTIONS")


def test_agent_system_prompt_appends_custom_instructions() -> None:
    definition = {
        "id": "d1",
        "name": "reviewer",
        "displayName": "代码审查",
        "systemPrompt": "你只做审查。",
    }
    without = _build_agent_system_prompt(definition)
    directive = (
        "【用户自定义长期指令（桌面端偏好补充）】\n"
        "<<<CUSTOM_INSTRUCTIONS\n先给结论\nCUSTOM_INSTRUCTIONS>>>"
    )
    with_instructions = _build_agent_system_prompt(definition, directive)
    assert with_instructions.endswith(directive)
    assert with_instructions.startswith(without)
    assert _build_agent_system_prompt(definition, "   ") == without


def test_agent_chat_request_accepts_optional_model_speed() -> None:
    plain = AgentChatRequest(message="你好")
    assert plain.model_speed is None
    fastest = AgentChatRequest(message="你好", model_speed="fastest")
    assert fastest.model_speed == "fastest"


@pytest.mark.asyncio
async def test_resolve_agent_model_speed_precedence(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[tuple[str | None, str | None, str | None]] = []

    async def fake_master_for(
        user_id: str | None, explicit: str | None, model_speed: str | None = None
    ) -> str:
        calls.append((user_id, explicit, model_speed))
        return "master-fast-model"

    monkeypatch.setattr(agent_chat_module, "_master_model_for", fake_master_for)
    monkeypatch.setattr(agent_chat_module, "deployment_master_model", lambda: "deploy-model")

    fastest_req = AgentChatRequest(message="你好", model_speed="fastest")
    assert await _resolve_agent_model({"model": "pinned-agent-model"}, fastest_req, "u1") == (
        "pinned-agent-model"
    )
    assert calls == []

    picked_req = AgentChatRequest(message="你好", model="user-picked", model_speed="fastest")
    assert await _resolve_agent_model({}, picked_req, "u1") == "user-picked"
    assert calls == []

    assert await _resolve_agent_model({}, fastest_req, "u1") == "master-fast-model"
    assert calls == [("u1", None, "fastest")]

    default_req = AgentChatRequest(message="你好")
    assert await _resolve_agent_model({}, default_req, "u1") == "deploy-model"


def test_session_prefix_separates_agent_conversations() -> None:
    fresh = agent_session_id("def-123", None)
    assert fresh.startswith(f"{AGENT_SESSION_PREFIX}def-123-")
    # 已有会话原样沿用（换 ID 等于断开上下文）
    assert agent_session_id("def-123", "agent-def-123-999") == "agent-def-123-999"


def test_finalize_marks_agent_persona_and_tool_face() -> None:
    data = _finalize_agent_data(
        {"final_response": "这句话是建议，也是我亲手做完的结果。"},
        {"id": "d1", "name": "reviewer", "displayName": "代码审查", "role": "reviewer"},
    )
    assert data["persona"] == "agent"
    # 工具面是一个包入口（内部再按 pack 做减法），不是空、也不是总管的五件套
    assert data["tools"] == ["subagent_tools"]
    assert data["agent"]["id"] == "d1"
    assert data["agent"]["mode"] == "single-chat"
    assert data["agent"]["displayName"] == "代码审查"


def _rename_request(title_json: str) -> Request:
    async def receive() -> dict[str, Any]:
        return {"type": "http.request", "body": title_json.encode("utf-8"), "more_body": False}

    return Request(
        {
            "type": "http",
            "method": "PATCH",
            "path": "/api/v1/ai/master/agents/def-1/chat/sessions/agent-def-1-abc",
        },
        receive=receive,
    )


@pytest.mark.asyncio
async def test_agent_sessions_support_title_search_and_pagination(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """单聊历史与总管同口径：自定义标题、正文搜索、offset 分页、标题行不混进正文。"""

    async def fake_require(_request: Request) -> str:
        return "user-1"

    async def fake_fetch(_user_id: str | None, _definition_id: str) -> dict[str, Any]:
        return {"id": "def-1"}

    async def fake_list(user_id: str | None = None) -> list[str]:
        assert user_id == "user-1"
        return ["agent-def-1-old", "agent-def-1-new", "agent-other-1"]

    rows: dict[str, list[dict[str, Any]]] = {
        "agent-def-1-new": [
            {
                "role": "user",
                "content": "新问题",
                "timestamp": "2026-12-16T10:00:00",
            },
            {
                "role": "assistant",
                "content": "新回答",
                "timestamp": "2026-12-16T10:00:05",
            },
        ],
        "agent-def-1-old": [
            {
                "role": "user",
                "content": "最早的问题",
                "timestamp": "2026-12-15T10:00:00",
            },
            {
                "role": "assistant",
                "content": "蓝色钥匙还在",
                "timestamp": "2026-12-15T10:00:05",
            },
            {
                "role": "session_title",
                "content": "周报整理",
                "timestamp": "2026-12-15T10:00:10",
            },
        ],
    }

    async def fake_get(
        session_id: str, limit: int = 100, *, user_id: str | None = None
    ) -> list[dict[str, Any]]:
        return rows.get(session_id, [])

    monkeypatch.setattr(agent_chat_module, "require_request_user_id", fake_require)
    monkeypatch.setattr(agent_chat_module, "_fetch_definition", fake_fetch)
    monkeypatch.setattr(agent_chat_module.memory_store, "list_sessions", fake_list)
    monkeypatch.setattr(agent_chat_module.memory_store, "get", fake_get)

    request = Request({"type": "http", "method": "GET", "path": "/chat/sessions"})
    first = await agent_chat_module.agent_chat_sessions("def-1", request, limit=1, offset=0)
    second = await agent_chat_module.agent_chat_sessions("def-1", request, limit=1, offset=1)

    assert [item["session_id"] for item in first["data"]["sessions"]] == ["agent-def-1-new"]
    assert first["data"]["total"] == 2
    old = second["data"]["sessions"][0]
    assert old["session_id"] == "agent-def-1-old"
    assert old["title"] == "周报整理"
    assert "蓝色钥匙" in old["search_text"]
    assert "周报整理" not in old["search_text"]
    assert second["data"]["total"] == 2


@pytest.mark.asyncio
async def test_agent_session_rename_appends_title_row(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """单聊改名复用 session_title 行，并校验会话确实属于这个智能体。"""
    added: list[tuple[str, str, str, str | None]] = []

    async def fake_require(_request: Request) -> str:
        return "user-1"

    async def fake_fetch(_user_id: str | None, _definition_id: str) -> dict[str, Any]:
        return {"id": "def-1"}

    async def fake_add(
        session_id: str,
        role: str,
        content: str,
        metadata: Any = None,
        *,
        user_id: str | None = None,
    ) -> None:
        added.append((session_id, role, content, user_id))

    monkeypatch.setattr(agent_chat_module, "require_request_user_id", fake_require)
    monkeypatch.setattr(agent_chat_module, "_fetch_definition", fake_fetch)
    monkeypatch.setattr(agent_chat_module.memory_store, "add", fake_add)

    body = await agent_chat_module.agent_chat_session_rename(
        "def-1", _rename_request('{"title": "  周报整理  "}'), "agent-def-1-abc"
    )

    assert added == [("agent-def-1-abc", "session_title", "周报整理", "user-1")]
    assert body["data"]["title"] == "周报整理"


@pytest.mark.asyncio
async def test_agent_session_rename_rejects_foreign_session(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """不能借别的智能体名前缀给别人的单聊会话改名（400）。"""
    from fastapi import HTTPException

    async def fake_require(_request: Request) -> str:
        return "user-1"

    monkeypatch.setattr(agent_chat_module, "require_request_user_id", fake_require)
    with pytest.raises(HTTPException) as exc:
        await agent_chat_module.agent_chat_session_rename(
            "def-1", _rename_request('{"title": "x"}'), "agent-other-1-abc"
        )
    assert exc.value.status_code == 400


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
