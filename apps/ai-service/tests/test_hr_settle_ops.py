# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio
import sys
import types

from app.tools import hr_tools
from app.tools.hr_tools import HR_SETTLE_OPS_DESCRIPTION, hr_settle_ops


def _run(coro):
    return asyncio.run(coro)


def _stub_ticket(monkeypatch):
    monkeypatch.setattr(
        hr_tools,
        "internal_service_headers",
        lambda user_id, scope, legacy_token=None: {
            "x-user-id": str(user_id),
            "x-internal-service-ticket": f"ticket:{scope}",
        },
    )


def _install_fake_httpx(monkeypatch, *, payload=None):
    calls = []

    class _Client:
        def __init__(self, timeout=None):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def request(self, method, url, headers=None, params=None, json=None):
            calls.append(
                {"method": method, "url": url, "params": params, "json": json}
            )
            return type("Resp", (), {"status_code": 200, "json": lambda self: payload})()

    monkeypatch.setitem(sys.modules, "httpx", types.SimpleNamespace(AsyncClient=_Client))
    return calls


def test_description_covers_chain():
    assert "daily.generate" in HR_SETTLE_OPS_DESCRIPTION
    assert "monthly.generate" in HR_SETTLE_OPS_DESCRIPTION
    assert "overwriteSigned" in HR_SETTLE_OPS_DESCRIPTION
    assert "算薪" in HR_SETTLE_OPS_DESCRIPTION


def test_daily_generate_posts_filter(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch,
        payload={"code": 0, "data": {"periodMonth": "2026-11", "employeeDays": 40, "inserted": 30, "updated": 10}},
    )
    result = _run(
        hr_settle_ops(
            {
                "__user_id": "u-1",
                "action": "daily.generate",
                "payload": {"periodMonth": "2026-11", "employeeId": "e-1"},
            }
        )
    )
    assert result["ok"] is True
    assert result["daily"]["employeeDays"] == 40
    assert "40 人天" in result["message"]
    assert "新增 30 条" in result["message"]
    assert "更新 10 条" in result["message"]
    assert calls[0]["method"] == "POST"
    assert calls[0]["url"].endswith("/api/hr-settle/daily")
    assert calls[0]["json"] == {"periodMonth": "2026-11", "employeeId": "e-1"}


def test_monthly_generate_overwrite_flag(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch,
        payload={
            "code": 0,
            "data": {"employees": 1, "inserted": 0, "updated": 1, "skippedSigned": 0},
        },
    )
    result = _run(
        hr_settle_ops(
            {
                "__user_id": "u-1",
                "action": "monthly.generate",
                "payload": {"periodMonth": "2026-11", "overwriteSigned": True},
            }
        )
    )
    assert result["ok"] is True
    assert calls[0]["json"] == {"periodMonth": "2026-11", "overwriteSigned": True}
    assert "月结已生成" in result["message"]
    assert "新增 0 条" in result["message"]
    assert "更新 1 条" in result["message"]


def test_monthly_list(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch,
        payload={"code": 0, "data": {"periodMonth": "2026-11", "rows": [{"employeeId": "e-1"}]}},
    )
    result = _run(
        hr_settle_ops(
            {"__user_id": "u-1", "action": "monthly.list", "payload": {"periodMonth": "2026-11"}}
        )
    )
    assert result["ok"] is True
    assert result["count"] == 1
    assert calls[0]["method"] == "GET"
    assert calls[0]["params"] == {"periodMonth": "2026-11"}


def test_bad_period_rejected_before_request(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(monkeypatch, payload={"code": 0, "data": {}})
    result = _run(
        hr_settle_ops(
            {"__user_id": "u-1", "action": "daily.generate", "payload": {"periodMonth": "2026/11"}}
        )
    )
    assert result["ok"] is False
    assert result["errorCode"] == "INVALID_PERIOD"
    assert calls == []


def test_registered_in_pack_and_handlers():
    from app.services import mcp_server as ms
    from app.services.master_tools.tool_pack import PACKS

    assert "hr_settle_ops" in PACKS["business"]
    assert "hr_settle_ops" in {tool.name for tool in ms._TOOLS}
    assert "hr_settle_ops" in ms._TOOL_HANDLERS
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
