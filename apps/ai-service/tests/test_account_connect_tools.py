from __future__ import annotations

from typing import Any

from app.tools import account_connect_tools
from app.tools.account_connect_tools import start_account_connect

_UID = "11111111-2222-4333-8444-555555555555"


class TestStartAccountConnect:
    async def test_starts_scan_login_task(self, monkeypatch):
        calls: list[dict[str, Any]] = []

        async def fake_api(method, path, **kwargs):
            calls.append({"method": method, "path": path, **kwargs})
            return {"ok": True, "task_id": "task-1", "platform": "douyin", "status": "pending"}

        monkeypatch.setattr(account_connect_tools, "api_request", fake_api)
        res = await start_account_connect({"__user_id": _UID, "platform": "Douyin"})
        assert res["ok"] is True
        assert res["taskId"] == "task-1"
        assert res["platform"] == "douyin"
        assert res["status"] == "pending"
        assert res["qrUrl"] == "/api/publish/scan-login/task-1/qr"
        assert calls[0]["method"] == "POST"
        assert calls[0]["path"] == "/api/publish/scan-login/start"
        assert calls[0]["body"] == {"platform": "douyin", "reuse_session": True}

    async def test_invalid_platform_and_missing_user(self):
        res = await start_account_connect({"__user_id": _UID, "platform": "../admin"})
        assert res["ok"] is False and res["errorCode"] == "INVALID_PLATFORM"
        res = await start_account_connect({"platform": "douyin"})
        assert res["ok"] is False and res["errorCode"] == "MISSING_USER"

    async def test_api_failure_is_structured(self, monkeypatch):
        async def fake_fail(method, path, **kwargs):
            return {"ok": False, "errorCode": "HTTP_400", "message": "不支持的平台"}

        monkeypatch.setattr(account_connect_tools, "api_request", fake_fail)
        res = await start_account_connect({"__user_id": _UID, "platform": "unknown-platform"})
        assert res["ok"] is False and res["errorCode"] == "HTTP_400"