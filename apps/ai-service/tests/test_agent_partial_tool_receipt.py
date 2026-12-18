# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""子智能体工具已成功、后续模型异常时用工具回执收口，不丢已完成工作。"""

from __future__ import annotations

import json
from typing import Any

import pytest

import app.services.agent_orchestrator as orch_mod
from app.services.agent_orchestrator import AgentDefinition, agent_orchestrator
from app.services.memory import memory_store


@pytest.fixture(autouse=True)
def force_memory_mode():
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()
    yield
    memory_store._use_redis = False
    memory_store._redis = None
    memory_store._store.clear()


class _FakeToolDef:
    def __init__(self, name: str) -> None:
        self.name = name
        self.description = "fake"
        self.input_schema: dict[str, Any] = {"type": "object", "properties": {}}


class _FakeMcp:
    def __init__(self) -> None:
        self.executed: list[str] = []

    def list_tools(self) -> list[_FakeToolDef]:
        return [_FakeToolDef("write_file")]

    async def call_tool(self, name: str, arguments: dict[str, Any] | None = None, **_: Any) -> dict[str, Any]:
        self.executed.append(name)
        return {"ok": True, "tool": name, "result": "已写入 a.py"}


class _FakeGateway:
    def __init__(self) -> None:
        self.script = [
            {
                "content": "",
                "tool_calls": [
                    {
                        "id": "call-1",
                        "type": "function",
                        "function": {"name": "write_file", "arguments": json.dumps({"path": "a.py"})},
                    }
                ],
            },
            {"error": True, "errorCode": "MODEL_TOOL_CAPABILITY_UNVERIFIED", "errorMessage": "能力未验证"},
            {"error": True, "errorCode": "MODEL_TOOL_CAPABILITY_UNVERIFIED", "errorMessage": "能力未验证"},
        ]

    async def complete(self, messages: list[dict[str, Any]], model: str | None = None, **kwargs: Any) -> dict[str, Any]:
        if not self.script:
            return {"content": "不应再调用"}
        return self.script.pop(0)


@pytest.mark.asyncio
async def test_successful_tool_kept_when_later_model_capability_error(monkeypatch: Any) -> None:
    agent = AgentDefinition(
        name="receipt-probe-agent",
        description="receipt probe",
        system_prompt="你是测试智能体",
        tools=["write_file"],
        max_iterations=3,
    )
    agent_orchestrator.registry.register(agent)
    fake_mcp = _FakeMcp()
    fake_gateway = _FakeGateway()
    monkeypatch.setattr(orch_mod, "mcp_server", fake_mcp)
    monkeypatch.setattr(orch_mod, "llm_gateway", fake_gateway)
    try:
        result = await agent_orchestrator.invoke(
            agent_name=agent.name,
            user_input="把 a.py 写好",
            session_id="receipt-session",
        )
    finally:
        agent_orchestrator.registry.remove(agent.name)

    assert fake_mcp.executed == ["write_file"]
    assert result.status == "completed"
    assert "已完成工具调用" in result.output
    assert "已写入 a.py" in result.output
    assert result.error is None
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
