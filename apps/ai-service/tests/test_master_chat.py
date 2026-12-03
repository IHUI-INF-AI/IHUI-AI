# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""P3-01/P3-02 总管对话：人格与四工具由服务端固定，不由请求体决定。"""

from __future__ import annotations

from typing import Any

import pytest
from starlette.requests import Request

from app.agents.master_profile import MASTER_SYSTEM_PROMPT, MASTER_TOOL_NAMES
from app.api.v1 import master_chat as module
from app.api.v1.master_chat import MasterChatRequest, master_chat, master_chat_history


@pytest.mark.asyncio
async def test_master_chat_pins_persona_and_tools(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}

    async def fake_require(_request: Request) -> str:
        return "user-1"

    async def fake_chat(**kwargs: Any) -> object:
        captured.update(kwargs)
        return object()

    monkeypatch.setattr(module, "require_request_user_id", fake_require)
    monkeypatch.setattr(module.conversation_service, "chat", fake_chat)
    monkeypatch.setattr(
        module.conversation_service,
        "result_to_dict",
        lambda _result: {"final_response": "已处理", "trace": []},
    )
    monkeypatch.setattr(module, "scan_output", lambda _text: None)
    monkeypatch.setattr(module, "annotate_ai_generated", lambda data: data)
    monkeypatch.setattr(module, "default_chat_model", lambda: "agnes/master-default")

    request = Request({"type": "http", "method": "POST", "path": "/api/v1/ai/master/chat"})
    body = await master_chat(MasterChatRequest(message="列一下我的智能体"), request)

    assert body["data"]["persona"] == "master"
    assert body["data"]["tools"] == list(MASTER_TOOL_NAMES)
    assert captured["allowed_tools"] == list(MASTER_TOOL_NAMES)
    assert captured["system_prompt"] == MASTER_SYSTEM_PROMPT
    assert captured["user_id"] == "user-1"
    assert captured["model"] == "agnes/master-default"


@pytest.mark.asyncio
async def test_master_chat_keeps_explicit_model(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}

    async def fake_require(_request: Request) -> str:
        return "user-1"

    async def fake_chat(**kwargs: Any) -> object:
        captured.update(kwargs)
        return object()

    monkeypatch.setattr(module, "require_request_user_id", fake_require)
    monkeypatch.setattr(module.conversation_service, "chat", fake_chat)
    monkeypatch.setattr(
        module.conversation_service,
        "result_to_dict",
        lambda _result: {"final_response": "已处理", "trace": []},
    )
    monkeypatch.setattr(module, "scan_output", lambda _text: None)
    monkeypatch.setattr(module, "annotate_ai_generated", lambda data: data)
    monkeypatch.setattr(module, "default_chat_model", lambda: "agnes/master-default")

    request = Request({"type": "http", "method": "POST", "path": "/api/v1/ai/master/chat"})
    await master_chat(
        MasterChatRequest(message="列一下我的智能体", model="agnes/explicit"), request
    )

    assert captured["model"] == "agnes/explicit"


@pytest.mark.asyncio
async def test_master_chat_applies_custom_display_name(monkeypatch: pytest.MonkeyPatch) -> None:
    captured: dict[str, Any] = {}

    async def fake_require(_request: Request) -> str:
        return "user-1"

    async def fake_chat(**kwargs: Any) -> object:
        captured.update(kwargs)
        return object()

    monkeypatch.setattr(module, "require_request_user_id", fake_require)
    monkeypatch.setattr(module.conversation_service, "chat", fake_chat)
    monkeypatch.setattr(
        module.conversation_service,
        "result_to_dict",
        lambda _result: {"final_response": "好的", "trace": []},
    )
    monkeypatch.setattr(module, "scan_output", lambda _text: None)
    monkeypatch.setattr(module, "annotate_ai_generated", lambda data: data)
    monkeypatch.setattr(module, "default_chat_model", lambda: "agnes/master-default")

    request = Request({"type": "http", "method": "POST", "path": "/api/v1/ai/master/chat"})
    body = await master_chat(
        MasterChatRequest(message="你是谁", master_name="小度"), request
    )

    assert "「小度」" in captured["system_prompt"]
    assert body["data"]["display_name"] == "小度"


@pytest.mark.asyncio
async def test_master_chat_rejects_empty_message() -> None:
    with pytest.raises(ValueError):
        MasterChatRequest(message="")


@pytest.mark.asyncio
async def test_master_history_returns_text_and_tool_calls(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fake_require(_request: Request) -> str:
        return "user-1"

    async def fake_get(
        session_id: str, *, limit: int, user_id: str | None
    ) -> list[dict[str, Any]]:
        assert session_id == "conv-history-1"
        assert limit == 60
        assert user_id == "user-1"
        return [
            {
                "role": "user",
                "content": "查一下健康",
                "timestamp": "2026-11-30T00:48:56.381Z",
            },
            {
                "role": "assistant",
                "content": "健康检查完成",
                "timestamp": "2026-11-30T00:48:57.381",
                "metadata": {
                    "tool_calls": [
                        {
                            "tool": "agent_ops",
                            "arguments": {"action": "health"},
                            "result": {"ok": True},
                            "ok": True,
                            "duration_ms": 16.0,
                        }
                    ]
                },
            },
            {"role": "system", "content": "不应返回", "timestamp": "2026-11-30T00:48:58"},
        ]

    monkeypatch.setattr(module, "require_request_user_id", fake_require)
    monkeypatch.setattr(module.memory_store, "get", fake_get)

    request = Request({"type": "http", "method": "GET", "path": "/api/v1/ai/master/chat/history"})
    body = await master_chat_history(
        request=request, session_id="conv-history-1", limit=60
    )

    messages = body["data"]["messages"]
    assert [item["role"] for item in messages] == ["user", "assistant"]
    assert messages[1]["content"] == "健康检查完成"
    assert messages[1]["created_at"] == "2026-11-30T00:48:57.381Z"
    assert messages[1]["tool_calls"][0]["tool"] == "agent_ops"
    assert messages[1]["tool_calls"][0]["duration_ms"] == 16.0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
