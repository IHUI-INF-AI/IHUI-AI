# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""单智能体单聊（agent_chat）：人格拼装、会话前缀、出口不冒充总管。

这三个点都是"客户端不能改、只由服务端定"的语义，测的是语义本身，
不是某一段字符串的排版。
"""

from __future__ import annotations

from app.api.v1.agent_chat import (
    AGENT_SESSION_PREFIX,
    _build_agent_system_prompt,
    _finalize_agent_data,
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


# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
