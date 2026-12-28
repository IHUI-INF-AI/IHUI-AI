# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""发布账号体检与发布复盘工具测试（2026-12-29 立）。外部依赖全部 monkeypatch。"""

from __future__ import annotations

from typing import Any

from app.core.llm_gateway import llm_gateway
from app.tools import account_health_tools, publish_review_tools
from app.tools.account_health_tools import check_account_health, renew_account_session
from app.tools.publish_review_tools import review_publish_task

_UID = "11111111-2222-4333-8444-555555555555"


def _account(
    account_id: int, status: str = "active", session: str | None = "healthy", blocked: bool = False
) -> dict[str, Any]:
    return {
        "accountId": account_id,
        "platform": "douyin",
        "displayName": f"账号{account_id}",
        "status": status,
        "sessionStatus": session,
        "publishBlocked": blocked,
        "publishBlockReason": "被标记禁止发布" if blocked else None,
        "lastVerifiedAt": "2026-12-28T10:00:00+08:00",
        "lastVerifyMsg": None,
    }


class TestCheckAccountHealth:
    async def test_categories_and_filter(self, monkeypatch):
        items = [
            _account(1),
            _account(2, session="expired"),
            _account(3, status="disabled"),
            _account(4, session=None),
            _account(5, blocked=True),
        ]

        async def fake_list(arguments):
            assert arguments["__user_id"] == "user-1"
            assert arguments["include_disabled"] is True
            return {"tool": "list_publish_accounts", "ok": True, "items": items}

        monkeypatch.setattr(account_health_tools, "list_publish_accounts", fake_list)
        res = await check_account_health({"__user_id": "user-1"})
        assert res["ok"] is True
        assert res["checked"] == 5
        assert res["valid"] == [1]
        assert res["invalid"] == [2, 3, 4, 5]
        reasons = {item["accountId"]: item["reason"] for item in res["details"]}
        assert "会话状态为 expired" in reasons[2]
        assert "禁止发布" in reasons[5]

        filtered = await check_account_health({"__user_id": "user-1", "accountIds": ["1", 2]})
        assert filtered["checked"] == 2
        assert filtered["valid"] == [1]
        assert filtered["invalid"] == [2]

    async def test_bad_ids_and_list_error(self, monkeypatch):
        res = await check_account_health({"accountIds": "1"})
        assert res["ok"] is False and res["errorCode"] == "INVALID_ACCOUNT_IDS"

        async def fake_fail(arguments):
            return {"ok": False, "errorCode": "DB_UNAVAILABLE", "message": "账号库不可用"}

        monkeypatch.setattr(account_health_tools, "list_publish_accounts", fake_fail)
        res = await check_account_health({"__user_id": "user-1"})
        assert res["ok"] is False and res["errorCode"] == "DB_UNAVAILABLE"


class TestRenewAccountSession:
    async def test_renew_success_and_api_error(self, monkeypatch):
        calls: list[dict[str, Any]] = []

        async def fake_api(method, path, **kwargs):
            calls.append({"method": method, "path": path, **kwargs})
            return {
                "ok": True,
                "account_id": 7,
                "platform": "douyin",
                "success": True,
                "message": "Cookie 已续期",
            }

        monkeypatch.setattr(account_health_tools, "api_request", fake_api)
        res = await renew_account_session({"__user_id": _UID, "accountId": 7})
        assert res["ok"] is True
        assert res["renewed"] is True
        assert res["accountId"] == 7
        assert res["nextAt"] == ""
        assert calls[0]["path"] == "/api/publish/accounts/7/refresh-cookie"
        assert calls[0]["tool"] == "renew_account_session"

        async def fake_fail(method, path, **kwargs):
            return {"ok": False, "errorCode": "HTTP_404", "message": "账号不存在"}

        monkeypatch.setattr(account_health_tools, "api_request", fake_fail)
        res = await renew_account_session({"__user_id": _UID, "accountId": 7})
        assert res["ok"] is False and res["errorCode"] == "HTTP_404"

    async def test_invalid_account_id_and_user(self):
        res = await renew_account_session({"__user_id": _UID, "accountId": 0})
        assert res["ok"] is False and res["errorCode"] == "INVALID_ACCOUNT_ID"
        res = await renew_account_session({"accountId": 7})
        assert res["ok"] is False and res["errorCode"] == "MISSING_USER"


class TestReviewPublishTask:
    def _task(self) -> dict[str, Any]:
        return {
            "ok": True,
            "taskId": "task-1",
            "title": "AI 出稿怎么省时间",
            "format": "md",
            "status": "partial",
            "error": None,
            "challenges": [],
            "platforms": [
                {
                    "platform": "douyin",
                    "success": True,
                    "errorMessage": None,
                    "durationMs": 1200,
                    "metrics": {"views": 1000, "likes": 20, "comments": 3, "shares": 1},
                },
                {
                    "platform": "xiaohongshu",
                    "success": False,
                    "errorMessage": "cookie expired",
                    "durationMs": 300,
                    "metrics": None,
                },
            ],
            "metricsAvailable": True,
        }

    async def test_review_json(self, monkeypatch):
        async def fake_task(arguments):
            assert arguments["task_id"] == "task-1"
            assert arguments["__user_id"] == "user-1"
            return self._task()

        captured: dict[str, Any] = {}

        async def fake_complete(messages, model=None, **kwargs):
            captured["messages"] = messages
            return {
                "content": '{"review":"抖音有基础播放，小红书因登录态失败。",'
                '"suggestions":["先修复小红书登录态","保留抖音标题结构"]}',
                "model": "auto-test",
                "usage": {},
            }

        monkeypatch.setattr(publish_review_tools, "get_publish_task", fake_task)
        monkeypatch.setattr(llm_gateway, "_is_stub_mode", lambda: False)
        monkeypatch.setattr(llm_gateway, "complete", fake_complete)
        res = await review_publish_task({"__user_id": "user-1", "taskId": "task-1"})
        assert res["ok"] is True
        assert res["review"].startswith("抖音有基础播放")
        assert res["suggestions"] == ["先修复小红书登录态", "保留抖音标题结构"]
        assert "cookie expired" in captured["messages"][1]["content"]

    async def test_no_data_refuses(self, monkeypatch):
        async def fake_task(arguments):
            return {
                "ok": True,
                "taskId": "task-2",
                "title": "草稿",
                "status": "draft",
                "platforms": [],
                "metricsAvailable": False,
            }

        monkeypatch.setattr(publish_review_tools, "get_publish_task", fake_task)
        res = await review_publish_task({"__user_id": "user-1", "messageId": "task-2"})
        assert res["ok"] is False and res["errorCode"] == "NO_REVIEW_DATA"

    async def test_task_error_passthrough(self, monkeypatch):
        async def fake_task(arguments):
            return {"ok": False, "errorCode": "TASK_NOT_FOUND", "message": "任务不存在"}

        monkeypatch.setattr(publish_review_tools, "get_publish_task", fake_task)
        res = await review_publish_task({"__user_id": "user-1", "taskId": "missing"})
        assert res["ok"] is False and res["errorCode"] == "TASK_NOT_FOUND"


def test_registered_in_mcp_registry_and_tool_pack():
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS
    from app.services.master_tools.tool_pack import PACKS

    expected = {"check_account_health", "renew_account_session", "review_publish_task"}
    names = {tool.name for tool in _TOOLS}
    assert expected <= names
    assert expected <= set(_TOOL_HANDLERS)
    assert expected <= set(PACKS["publish"])