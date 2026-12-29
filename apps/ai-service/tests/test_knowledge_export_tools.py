from __future__ import annotations

import json
from typing import Any

import pytest

from app.tools import knowledge_export_tools
from app.tools.knowledge_export_tools import export_knowledge

_UID = "11111111-2222-4333-8444-555555555555"


def _fake_api(calls: list[dict[str, Any]]):
    async def fake(method, path, *, tool, user_id, params=None, body=None, scope="api-tools", timeout=30.0):
        calls.append({"method": method, "path": path, "params": params, "tool": tool, "user_id": user_id})
        if path == "/api/knowledge/docs":
            return {
                "ok": True,
                "data": [
                    {"id": 1, "title": "发布流程", "chunkCount": 2},
                    {"id": 2, "title": "账号规范", "chunkCount": 1},
                ],
            }
        if path == "/api/knowledge/docs/1/chunks":
            return {"ok": True, "data": [{"content": "第一段"}, {"content": "第二段"}]}
        if path == "/api/knowledge/docs/2/chunks":
            return {"ok": True, "data": [{"content": "账号先体检"}]}
        raise AssertionError(path)

    return fake


class TestExportKnowledge:
    async def test_markdown_export_joins_title_and_chunks(self, monkeypatch):
        calls: list[dict[str, Any]] = []
        monkeypatch.setattr(knowledge_export_tools, "api_request", _fake_api(calls))
        res = await export_knowledge({"__user_id": _UID, "format": "markdown"})
        assert res["ok"] is True
        assert res["format"] == "markdown"
        assert res["count"] == 2
        assert res["truncated"] is False
        assert "# 发布流程" in res["content"]
        assert "第一段\n\n第二段" in res["content"]
        assert "# 账号规范" in res["content"]
        assert calls[0]["path"] == "/api/knowledge/docs"
        assert calls[0]["params"] == {"limit": 200, "offset": 0}
        assert calls[1]["params"] == {"limit": 100}

    async def test_json_export_and_scope_filter(self, monkeypatch):
        calls: list[dict[str, Any]] = []
        monkeypatch.setattr(knowledge_export_tools, "api_request", _fake_api(calls))
        res = await export_knowledge({"__user_id": _UID, "format": "json", "scope": "账号"})
        assert res["ok"] is True
        assert res["count"] == 1
        parsed = json.loads(res["content"])
        assert parsed[0]["title"] == "账号规范"
        assert parsed[0]["content"] == "账号先体检"

    async def test_invalid_format_and_missing_user(self):
        res = await export_knowledge({"__user_id": _UID, "format": "xlsx"})
        assert res["ok"] is False and res["errorCode"] == "INVALID_FORMAT"
        res = await export_knowledge({"format": "json"})
        assert res["ok"] is False and res["errorCode"] == "MISSING_USER"

    async def test_list_failure_is_structured(self, monkeypatch):
        async def fake_fail(method, path, **kwargs):
            return {"ok": False, "errorCode": "HTTP_500", "message": "列表查询失败"}

        monkeypatch.setattr(knowledge_export_tools, "api_request", fake_fail)
        res = await export_knowledge({"__user_id": _UID, "format": "markdown"})
        assert res["ok"] is False and res["errorCode"] == "HTTP_500"