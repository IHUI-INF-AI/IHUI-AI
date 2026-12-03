# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""conversation_manage 工具层单测(2026-12-03 立)。

只锁两件事,都是"删错人/删错会话"的根因:
1. 缺省会话 id 必须取服务端注入的 __session_id,不能空着;
2. payload 显式给了 conversationId 时不得被 __session_id 覆盖。
action 路由/HTTP 出口由 api_ops_common 既有测试覆盖,此处只桩掉 dispatch。
"""

from __future__ import annotations

import asyncio
from typing import Any

from app.tools import conversation_tools


def _run(arguments: dict[str, Any], monkeypatch: Any) -> dict[str, Any]:
    captured: dict[str, Any] = {}

    async def fake_dispatch(tool: str, args: dict[str, Any], routes: Any, hint: str = "") -> dict[str, Any]:
        captured.update(args)
        return {"ok": True, "tool": tool, "deleted": True}

    monkeypatch.setattr(conversation_tools, "dispatch", fake_dispatch)
    result = asyncio.run(conversation_tools.conversation_manage(arguments))
    captured["__result"] = result
    return captured


def test_defaults_to_injected_session_id(monkeypatch: Any) -> None:
    got = _run(
        {"action": "delete", "__user_id": "u-1", "__session_id": "conv-123", "payload": {}},
        monkeypatch,
    )
    assert got["payload"]["conversationId"] == "conv-123"
    assert got["__result"]["deleted"] is True


def test_explicit_conversation_id_wins(monkeypatch: Any) -> None:
    got = _run(
        {
            "action": "delete",
            "__user_id": "u-1",
            "__session_id": "conv-123",
            "payload": {"conversationId": "conv-999"},
        },
        monkeypatch,
    )
    assert got["payload"]["conversationId"] == "conv-999"


def test_no_session_and_no_payload_leaves_id_empty(monkeypatch: Any) -> None:
    """两处都没有时不臆造 id —— 让 dispatch 按 MISSING_PATH_PARAM 明确失败。"""
    got = _run({"action": "delete", "__user_id": "u-1", "payload": {}}, monkeypatch)
    assert "conversationId" not in got["payload"]


def test_non_dict_payload_is_normalized(monkeypatch: Any) -> None:
    got = _run(
        {"action": "delete", "__user_id": "u-1", "__session_id": "conv-123", "payload": "oops"},
        monkeypatch,
    )
    assert got["payload"]["conversationId"] == "conv-123"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
