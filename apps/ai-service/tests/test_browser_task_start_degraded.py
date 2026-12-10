# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""按模板监看：浏览器侧异常不得再冒成「服务内部错误」(2026-12-10 立)。

用户真机截图:「按模板监看 · 服务内部错误」在对话留痕里出现,但服务端日志没有
可行动的说明。根因是 `start_task_template` 只接 `ValueError`/`TaskValidationError`,
Playwright 的 TargetClosed/BrowserClosed 会一路冒到全局兜底,前端只看到一句
500 通用文案。这里钉住三件事:

1. 建会话崩 → 503 且文案可执行,不是 500「服务内部错误」;
2. 绑定任务崩 → 回收本次自动建的会话,不留空白 context;
3. 持久化崩 → 任务已经生效,仍返回 200(旁路失败不能改写主结果)。
"""

from __future__ import annotations

from typing import Any

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.core.jwt_auth import get_current_user_id
from app.routers import browser_hub as browser_hub_router


class _Session:
    def __init__(self, session_id: str = "tab-new") -> None:
        self.session_id = session_id
        self.started: list[dict[str, Any]] = []

    async def start_task(self, payload: dict[str, Any]) -> dict[str, Any]:
        self.started.append(payload)
        return {"template_id": payload.get("template_id"), "checkpoints": []}

    async def get_current_url(self) -> str:
        return "https://example.com/"

    async def get_title(self) -> str:
        return "example"


class _BoomSession(_Session):
    async def start_task(self, payload: dict[str, Any]) -> dict[str, Any]:
        raise RuntimeError("Target page, context or browser has been closed")


@pytest.fixture
async def api(monkeypatch):
    app = FastAPI()
    app.include_router(browser_hub_router.router, prefix="/api")
    app.dependency_overrides[get_current_user_id] = lambda: "u-start"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client


async def test_create_session_browser_closed_returns_actionable_503(api, monkeypatch):
    async def boom(*_args, **_kwargs):
        raise RuntimeError("Target page, context or browser has been closed")

    monkeypatch.setattr(browser_hub_router.hub, "list_sessions", lambda _uid: [])
    monkeypatch.setattr(browser_hub_router.hub, "create_session", boom)

    res = await api.post(
        "/api/browser/task-templates/login-handoff/start",
        json={"url": "https://example.com/"},
    )
    assert res.status_code == 503
    detail = res.json()["detail"]
    assert "浏览器内核已断开" in detail
    assert "服务内部错误" not in detail


async def test_start_task_failure_closes_auto_created_session(api, monkeypatch):
    closed: list[str] = []

    async def create_session(**_kwargs):
        return _BoomSession("tab-boom")

    async def close_session(session_id: str, **_kwargs):
        closed.append(session_id)

    monkeypatch.setattr(browser_hub_router.hub, "list_sessions", lambda _uid: [])
    monkeypatch.setattr(browser_hub_router.hub, "create_session", create_session)
    monkeypatch.setattr(browser_hub_router.hub, "close_session", close_session)

    res = await api.post(
        "/api/browser/task-templates/login-handoff/start",
        json={"url": "https://example.com/"},
    )
    assert res.status_code == 503
    assert "服务内部错误" not in res.json()["detail"]
    assert closed == ["tab-boom"]


async def test_persist_failure_does_not_turn_success_into_500(api, monkeypatch):
    session = _Session("tab-ok")

    async def create_session(**_kwargs):
        return session

    async def persist_boom():
        raise RuntimeError("disk full")

    monkeypatch.setattr(browser_hub_router.hub, "list_sessions", lambda _uid: [])
    monkeypatch.setattr(browser_hub_router.hub, "create_session", create_session)
    monkeypatch.setattr(browser_hub_router.hub, "persist_sessions", persist_boom)

    res = await api.post(
        "/api/browser/task-templates/login-handoff/start",
        json={"url": "https://example.com/"},
    )
    assert res.status_code == 200
    assert res.json()["data"]["session_id"] == "tab-ok"
    assert session.started and session.started[0]["template_id"] == "login-handoff"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
