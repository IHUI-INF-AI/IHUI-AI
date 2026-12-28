# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""云端执行器入口：只认 master-cloud-dispatch 内部票。"""

from __future__ import annotations

from typing import Any

import pytest

from app.api.v1 import master_remote
from app.core.internal_secret_auth import TicketRejected


class _Request:
    def __init__(self, headers: dict[str, str] | None = None) -> None:
        self.headers = headers or {}


@pytest.mark.asyncio
async def test_remote_dispatch_rejects_missing_ticket(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CLOUD_EXECUTOR_ENABLED", "true")
    body = master_remote.RemoteDispatchRequest(payload={"mode": "single"})
    result = await master_remote.remote_dispatch(body, _Request())
    assert result["code"] == 401
    assert result["errorCode"] == "CLOUD_EXECUTOR_UNAUTHORIZED"


@pytest.mark.asyncio
async def test_remote_dispatch_rejects_wrong_scope(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CLOUD_EXECUTOR_ENABLED", "true")

    async def fake_verify(raw: str, scope: str) -> str:
        assert raw == "bad-ticket"
        assert scope == "master-cloud-dispatch"
        raise TicketRejected("scope_mismatch")

    monkeypatch.setattr(master_remote, "verify_internal_ticket", fake_verify)
    body = master_remote.RemoteDispatchRequest(payload={"mode": "single"})
    result = await master_remote.remote_dispatch(
        body, _Request({"x-internal-service-ticket": "bad-ticket"})
    )
    assert result["code"] == 401


@pytest.mark.asyncio
async def test_remote_dispatch_uses_ticket_subject_and_forces_local(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CLOUD_EXECUTOR_ENABLED", "true")
    captured: dict[str, Any] = {}

    async def fake_verify(raw: str, scope: str) -> str:
        assert raw == "good-ticket"
        assert scope == "master-cloud-dispatch"
        return "user-1"

    async def fake_handle(self: Any, payload: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
        captured["payload"] = payload
        captured["kwargs"] = kwargs
        return {"ok": True, "data": {"runId": "run-1"}}

    monkeypatch.setattr(master_remote, "verify_internal_ticket", fake_verify)
    from app.services.master_tools import ops as ops_module

    monkeypatch.setattr(ops_module.AgentOpsTool, "handle", fake_handle)
    body = master_remote.RemoteDispatchRequest(
        payload={"mode": "single", "executionTarget": "cloud"},
        ownerUserId="spoofed",
        masterSessionId="master-1",
    )
    result = await master_remote.remote_dispatch(
        body, _Request({"x-internal-service-ticket": "good-ticket"})
    )

    assert result["code"] == 0
    assert result["data"] == {"runId": "run-1"}
    assert captured["payload"]["executionTarget"] == "local"
    assert captured["kwargs"]["user_id"] == "user-1"
    assert captured["kwargs"]["master_session_id"] == "master-1"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
