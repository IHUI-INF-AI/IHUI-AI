# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import asyncio
import sys
import types

import pytest

from app.tools import hr_tools
from app.tools.hr_tools import HR_IMPORT_OPS_DESCRIPTION, hr_import_ops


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
                {
                    "method": method,
                    "url": url,
                    "headers": headers,
                    "params": params,
                    "json": json,
                }
            )
            return type("Resp", (), {"status_code": status, "json": lambda self: payload})()

        async def post(self, url, headers=None, data=None, files=None):
            calls.append(
                {
                    "method": "POST",
                    "url": url,
                    "headers": headers,
                    "data": data,
                    "files": files,
                }
            )
            return type("Resp", (), {"status_code": status, "json": lambda self: payload})()

    monkeypatch.setitem(sys.modules, "httpx", types.SimpleNamespace(AsyncClient=_Client))
    return calls


def test_description_mentions_full_write_chain():
    assert "batch.upload" in HR_IMPORT_OPS_DESCRIPTION
    assert "row.resolve" in HR_IMPORT_OPS_DESCRIPTION
    assert "batch.confirm" in HR_IMPORT_OPS_DESCRIPTION
    assert "10MB" in HR_IMPORT_OPS_DESCRIPTION


def test_upload_path_must_be_inside_workspace(tmp_path, monkeypatch):
    root = tmp_path / "workspace"
    root.mkdir()
    outside = tmp_path / "outside.csv"
    outside.write_text("工号,日期\nE1,2026-11-30\n", encoding="utf-8")
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(root))
    path, error = hr_tools._workspace_import_file(str(outside))
    assert path is None
    assert error is not None
    assert error["errorCode"] == "PATH_OUT_OF_WORKSPACE"


def test_upload_validates_extension_and_size(tmp_path, monkeypatch):
    root = tmp_path / "workspace"
    root.mkdir()
    txt = root / "bad.txt"
    txt.write_text("x", encoding="utf-8")
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(root))
    path, error = hr_tools._workspace_import_file(str(txt))
    assert path is None
    assert error is not None
    assert error["errorCode"] == "BAD_FILE_TYPE"

    csv = root / "good.csv"
    csv.write_text("工号,日期\nE1,2026-11-30\n", encoding="utf-8")
    path, error = hr_tools._workspace_import_file(str(csv))
    assert path == csv.resolve()
    assert error is None


def test_batch_upload_posts_multipart(tmp_path, monkeypatch):
    _stub_ticket(monkeypatch)
    root = tmp_path / "workspace"
    root.mkdir()
    csv = root / "attendance.csv"
    csv.write_text("工号,姓名,日期,上班打卡,下班打卡\nE1,张三,2026-11-30,09:00,18:00\n", encoding="utf-8")
    monkeypatch.setenv("MCP_WORKSPACE_ROOTS", str(root))
    calls = _install_fake_httpx(
        monkeypatch,
        payload={
            "code": 0,
            "data": {
                "batchId": "b-1",
                "importKind": "attendance",
                "status": "pending_review",
                "totalRows": 1,
                "matchedRows": 1,
                "conflictRows": 0,
                "notFoundRows": 0,
            },
        },
    )
    result = _run(
        hr_import_ops(
            {
                "__user_id": "u-1",
                "action": "batch.upload",
                "payload": {"filePath": str(csv), "periodMonth": "2026-11"},
            }
        )
    )
    assert result["ok"] is True
    assert result["batchId"] == "b-1"
    assert calls[0]["method"] == "POST"
    assert calls[0]["url"].endswith("/api/hr-import/batches")
    assert calls[0]["data"] == {"periodMonth": "2026-11", "importKind": "attendance"}
    assert calls[0]["files"]["file"][0] == "attendance.csv"


def test_batch_list_handles_array_data(monkeypatch):
    _stub_ticket(monkeypatch)
    _install_fake_httpx(
        monkeypatch, payload={"code": 0, "data": [{"id": "b-1"}, {"id": "b-2"}]}
    )
    result = _run(hr_import_ops({"__user_id": "u-1", "action": "batch.list"}))
    assert result["ok"] is True
    assert result["count"] == 2
    assert result["batches"][0]["id"] == "b-1"


def test_batch_detail_and_manual_resolve(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch,
        payload={"code": 0, "data": {"batch": {"id": "b-1"}, "rows": [{"id": "r-1"}]}},
    )
    result = _run(
        hr_import_ops(
            {"__user_id": "u-1", "action": "batch.detail", "payload": {"batchId": "b-1"}}
        )
    )
    assert result["ok"] is True
    assert result["rowCount"] == 1
    assert calls[0]["url"].endswith("/api/hr-import/batches/b-1")

    calls = _install_fake_httpx(monkeypatch, payload={"code": 0, "data": {"id": "r-1"}})
    result = _run(
        hr_import_ops(
            {
                "__user_id": "u-1",
                "action": "row.resolve",
                "payload": {"rowId": "r-1", "resolution": "manual", "finalValue": {"checkInTime": "09:10"}},
            }
        )
    )
    assert result["ok"] is True
    assert calls[0]["json"] == {"resolution": "manual", "finalValue": {"checkInTime": "09:10"}}


def test_manual_resolve_requires_final_value(monkeypatch):
    _stub_ticket(monkeypatch)
    result = _run(
        hr_import_ops(
            {
                "__user_id": "u-1",
                "action": "row.resolve",
                "payload": {"rowId": "r-1", "resolution": "manual"},
            }
        )
    )
    assert result["ok"] is False
    assert result["errorCode"] == "MISSING_FINAL_VALUE"


def test_confirm_and_discard(monkeypatch):
    _stub_ticket(monkeypatch)
    calls = _install_fake_httpx(
        monkeypatch, payload={"code": 0, "data": {"batchId": "b-1", "status": "confirmed"}}
    )
    result = _run(
        hr_import_ops({"__user_id": "u-1", "action": "batch.confirm", "payload": {"batchId": "b-1"}})
    )
    assert result["ok"] is True
    assert calls[0]["method"] == "POST"

    calls = _install_fake_httpx(
        monkeypatch, payload={"code": 0, "data": {"batchId": "b-1", "status": "rejected"}}
    )
    result = _run(
        hr_import_ops({"__user_id": "u-1", "action": "batch.discard", "payload": {"batchId": "b-1"}})
    )
    assert result["ok"] is True
    assert calls[0]["method"] == "DELETE"


def test_hr_import_ops_is_registered():
    from app.services import mcp_server as ms
    from app.services.master_tools.tool_pack import PACKS

    assert "hr_import_ops" in PACKS["business"]
    assert "hr_import_ops" in {tool.name for tool in ms._TOOLS}
    assert "hr_import_ops" in ms._TOOL_HANDLERS
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
