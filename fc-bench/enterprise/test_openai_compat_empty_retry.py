"""OpenAICompatLLM 200 空包有界重试回归：空回合不直接交给评测侧当 infra，耗尽仍留错。"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path
from typing import ClassVar

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import agentloop_multiturn_bench as bench


class _FakeResponse:
    status_code = 200
    text = ""

    def __init__(self, message: dict):
        self._message = message

    def json(self) -> dict:
        return {"choices": [{"message": self._message}]}


class _FakeClient:
    messages: ClassVar[list[dict]] = []
    calls: ClassVar[int] = 0

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc, tb):
        return False

    async def post(self, *args, **kwargs):
        type(self).calls += 1
        message = type(self).messages.pop(0)
        return _FakeResponse(message)


async def _no_sleep(seconds: float) -> None:
    del seconds


def test_empty_message_is_retried_then_recovers(monkeypatch) -> None:
    _FakeClient.messages = [{"content": "", "tool_calls": None}, {"content": "recovered"}]
    _FakeClient.calls = 0
    monkeypatch.setattr(bench.httpx, "AsyncClient", _FakeClient)
    monkeypatch.setattr(bench.asyncio, "sleep", _no_sleep)
    llm = bench.OpenAICompatLLM(
        model="m", base_url="http://127.0.0.1:9/v1", api_key="k", attempts=3
    )
    result = asyncio.run(llm([{"role": "user", "content": "hi"}], []))
    assert result["content"] == "recovered"
    assert result["tool_calls"] is None
    assert _FakeClient.calls == 2
    assert llm.last_error == ""


def test_empty_message_exhausted_keeps_infra_error(monkeypatch) -> None:
    _FakeClient.messages = [
        {"content": "", "tool_calls": None},
        {"content": "", "tool_calls": None},
    ]
    _FakeClient.calls = 0
    monkeypatch.setattr(bench.httpx, "AsyncClient", _FakeClient)
    monkeypatch.setattr(bench.asyncio, "sleep", _no_sleep)
    llm = bench.OpenAICompatLLM(
        model="m", base_url="http://127.0.0.1:9/v1", api_key="k", attempts=2
    )
    result = asyncio.run(llm([{"role": "user", "content": "hi"}], []))
    assert result["content"] == ""
    assert result["tool_calls"] is None
    assert _FakeClient.calls == 2
    assert llm.last_error == "openai_compat_empty_message"