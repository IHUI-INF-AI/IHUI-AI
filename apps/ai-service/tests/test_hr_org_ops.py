# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio
import sys
import types

from app.tools import hr_tools
from app.tools.hr_tools import HR_ORG_OPS_DESCRIPTION, hr_org_ops


def _run(coro):
    return asyncio.run(coro)


def _install_fake_httpx(monkeypatch, *, status=200, payload=None):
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
                {"method": method, "url": url, "headers": headers, "params": params, "json": json}
            )
            return type("Resp", (), {"status_code": status, "json": lambda self: payload})()

    monkeypatch.setitem(sys.modules, "httpx", types.SimpleNamespace(AsyncClient=_Client))
    return calls


def _stub_ticket(monkeypatch):
    monkeypatch.setattr(
        hr_tools,
        "internal_service_headers",
        lambda user_id, scope, legacy_token=None: {
            "x-user-id": str(user_id),
            "x-internal-service-ticket": f"ticket:{scope}",
        },
    )


def test_hr_org_ops_is_registered_in_business_pack():
    from app.services import mcp_server as ms
    from app.services.master_tools.tool_pack import PACKS

    assert "hr_org_ops" in PACKS["business"]
    assert "hr_org_ops" in {tool.name for tool in ms._TOOLS}
    assert "hr_org_ops" in ms._TOOL_HANDLERS


def test_hr_org_ops_description_mentions_write_boundary():
    assert "employee.create" in HR_ORG_OPS_DESCRIPTION
    assert "hr:attendance:manage" in HR_ORG_OPS_DESCRIPTION
    assert "当前登录用户" in HR_ORG_OPS_DESCRIPTION


def test_department_list(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch, payload={"code": 0, "data": {"list": [{"id": "d-1", "name": "研发部"}]}}
    )
    result = _run(hr_org_ops({"__user_id": "u-1", "action": "department.list"}))
    assert result["ok"] is True
    assert result["count"] == 1
    assert result["departments"][0]["name"] == "研发部"
    assert calls[0]["method"] == "GET"
    assert calls[0]["url"].endswith("/api/hr-attendance/departments")


def test_department_create_passes_body(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch, payload={"code": 0, "data": {"department": {"id": "d-2", "name": "测试部"}}}
    )
    result = _run(
        hr_org_ops(
            {
                "__user_id": "u-1",
                "action": "department.create",
                "payload": {"name": "测试部", "sortOrder": 3},
            }
        )
    )
    assert result["ok"] is True
    assert calls[0]["method"] == "POST"
    assert calls[0]["json"] == {"name": "测试部", "sortOrder": 3}


def test_employee_create_binds_current_user(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch,
        payload={"code": 0, "data": {"employee": {"id": "e-1", "employeeNo": "E2E-001"}}},
    )
    result = _run(
        hr_org_ops(
            {
                "__user_id": "u-1",
                "action": "employee.create",
                "payload": {
                    "employeeNo": "E2E-001",
                    "name": "测试员工",
                    "departmentId": "d-1",
                    "hireDate": "2026-11-30",
                },
            }
        )
    )
    assert result["ok"] is True
    assert result["bindToCurrentUser"] is True
    assert calls[0]["json"]["userId"] == "u-1"
    assert calls[0]["json"]["employeeNo"] == "E2E-001"


def test_employee_create_can_skip_binding(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch, payload={"code": 0, "data": {"employee": {"id": "e-2"}}}
    )
    result = _run(
        hr_org_ops(
            {
                "__user_id": "u-1",
                "action": "employee.create",
                "payload": {
                    "employeeNo": "E2E-002",
                    "name": "不绑账号",
                    "departmentId": "d-1",
                    "bindToCurrentUser": False,
                },
            }
        )
    )
    assert result["ok"] is True
    assert "userId" not in calls[0]["json"]


def test_employee_create_requires_fields(monkeypatch):
    _stub_ticket(monkeypatch)
    result = _run(
        hr_org_ops({"__user_id": "u-1", "action": "employee.create", "payload": {"name": "缺工号"}})
    )
    assert result["ok"] is False
    assert result["errorCode"] == "INVALID_EMPLOYEE_NO"


def test_unsupported_action_is_explicit():
    result = _run(hr_org_ops({"__user_id": "u-1", "action": "employee.delete"}))
    assert result["ok"] is False
    assert result["errorCode"] == "UNSUPPORTED_ACTION"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
