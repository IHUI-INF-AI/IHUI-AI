# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
"""2026-12-25:普通无工具对话流(通用 astream 路径)末引导续轮 —— 端到端 SSE 契约。

真实平台普通聊天在没有 agent_tools 时走 generic astream 路径;流内入队的 guide 必须在
上游 done 时被吸收:把本轮回答写回 assistant、发 steer(injected)、同流续答并只下发一次 done。
"""

from __future__ import annotations

import json
from typing import Any

from httpx import ASGITransport, AsyncClient

from app.main import app
from app.routers import llm as llm_router
from app.routers.llm import _steer_sessions


def _parse_sse_events(raw: str) -> list[dict[str, Any]]:
    events: list[dict[str, Any]] = []
    for block in raw.split("\n\n"):
        if not block.strip():
            continue
        event_type: str | None = None
        data: Any = None
        for line in block.split("\n"):
            if line.startswith("event:"):
                event_type = line[6:].strip()
            elif line.startswith("data:"):
                data_str = line[5:].strip()
                try:
                    data = json.loads(data_str)
                except (json.JSONDecodeError, ValueError):
                    data = data_str
        if event_type or data is not None:
            events.append({"event": event_type, "data": data})
    return events


async def test_plain_generic_stream_continues_on_queued_guide(monkeypatch) -> None:
    """generic astream 路径:首轮 done 前入队 guide ⇒ 续答并入 injected,不 dropped。"""
    sid = "steer-generic-test-session"
    calls: list[list[dict[str, Any]]] = []

    async def fake_astream(messages, model=None, owner_uuid=None, **kwargs):
        calls.append([dict(m) for m in messages])
        if len(calls) == 1:
            yield {"type": "chunk", "content": "第一段回答"}
            _steer_sessions.setdefault(sid, []).append(
                {
                    "text": "请举例说明",
                    "queuedAt": "2026-12-25T09:00:00Z",
                    "kind": "guide",
                }
            )
            yield {"type": "done", "model": "test-model", "usage": {}, "stub": True}
        else:
            yield {"type": "chunk", "content": "第二段续答"}
            yield {"type": "done", "model": "test-model", "usage": {}, "stub": True}

    monkeypatch.setattr(llm_router.llm_gateway, "astream", fake_astream)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.post(
            "/api/llm/complete/stream",
            json={
                "messages": [{"role": "user", "content": "原问题"}],
                "streamSessionId": sid,
            },
        )
        assert resp.status_code == 200
        raw = resp.text

    events = _parse_sse_events(raw)
    steer_events = [e for e in events if e["event"] == "steer"]
    assert [e["data"].get("phase") for e in steer_events] == ["injected"]
    assert steer_events[0]["data"].get("text") == "请举例说明"

    chunks = "".join(
        e["data"].get("content", "") for e in events if e["event"] == "chunk"
    )
    assert chunks == "第一段回答\n\n第二段续答"
    assert len([e for e in events if e["event"] == "done"]) == 1
    assert len(calls) == 2
    assert calls[1][-2] == {"role": "assistant", "content": "第一段回答"}
    assert calls[1][-1] == {"role": "user", "content": "请举例说明"}
    assert sid not in _steer_sessions