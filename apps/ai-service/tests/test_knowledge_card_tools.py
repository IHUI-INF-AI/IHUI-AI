# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""知识卡提取工具测试（2026-12-29 立）。LLM 与后端接口全部 monkeypatch。"""

from __future__ import annotations

from typing import Any

from app.core.llm_gateway import llm_gateway
from app.tools import knowledge_card_tools
from app.tools.knowledge_card_tools import extract_knowledge_cards

_UID = "11111111-2222-4333-8444-555555555555"


def _mock_llm(monkeypatch: Any, content: str) -> None:
    async def fake_complete(messages, model=None, **kwargs):
        return {"content": content, "model": "auto-test", "usage": {}}

    monkeypatch.setattr(llm_gateway, "_is_stub_mode", lambda: False)
    monkeypatch.setattr(llm_gateway, "complete", fake_complete)


class TestExtractKnowledgeCards:
    async def test_saves_new_and_skips_duplicate(self, monkeypatch):
        _mock_llm(
            monkeypatch,
            '```json\n{"cards":['
            '{"kind":"experience","title":"先查账号再出稿","content":"发布前先列账号","tags":["发布","账号"]},'
            '{"kind":"unknown","title":"已有知识卡","content":"已经在库里","tags":[]}'
            "]}\n```",
        )
        calls: list[dict[str, Any]] = []

        async def fake_api(method, path, *, tool, user_id, params=None, body=None, scope="api-tools", timeout=30.0):
            calls.append({"method": method, "path": path, "body": body, "scope": scope})
            if method == "GET":
                if params and params.get("q") == "已有知识卡":
                    return {"ok": True, "data": [{"title": "已有知识卡"}]}
                return {"ok": True, "data": []}
            return {"ok": True, "id": "card-1"}

        monkeypatch.setattr(knowledge_card_tools, "api_request", fake_api)
        res = await extract_knowledge_cards(
            {"__user_id": _UID, "source": "发布前先查账号，再出稿，避免白写。", "count": 2, "repoName": "IHUI"}
        )
        assert res["ok"] is True
        assert res["extracted"] == 2
        assert res["saved"] == 1
        assert res["duplicates"] == 1
        assert res["cards"][0]["status"] == "saved"
        assert res["cards"][0]["id"] == "card-1"
        assert res["cards"][1]["status"] == "duplicate"
        post = [call for call in calls if call["method"] == "POST"][0]
        assert post["path"] == "/api/knowledge-cards"
        assert post["scope"] == "knowledge-card"
        assert post["body"]["userId"] == _UID
        assert post["body"]["repoName"] == "IHUI"

    async def test_empty_cards_is_ok(self, monkeypatch):
        _mock_llm(monkeypatch, '{"cards":[]}')
        res = await extract_knowledge_cards({"__user_id": _UID, "source": "今天天气不错"})
        assert res["ok"] is True
        assert res["extracted"] == 0
        assert res["cards"] == []

    async def test_missing_user_and_bad_output(self, monkeypatch):
        res = await extract_knowledge_cards({"source": "原文"})
        assert res["ok"] is False and res["errorCode"] == "MISSING_USER"
        _mock_llm(monkeypatch, "不是 JSON")
        res = await extract_knowledge_cards({"__user_id": _UID, "source": "原文"})
        assert res["ok"] is False and res["errorCode"] == "INVALID_MODEL_OUTPUT"

    async def test_save_failure_returns_error(self, monkeypatch):
        _mock_llm(
            monkeypatch,
            '{"cards":[{"kind":"fact","title":"事实一","content":"内容一","tags":[]}]}',
        )

        async def fake_api(method, path, **kwargs):
            if method == "GET":
                return {"ok": True, "data": []}
            return {"ok": False, "errorCode": "HTTP_401", "message": "内部票无效"}

        monkeypatch.setattr(knowledge_card_tools, "api_request", fake_api)
        res = await extract_knowledge_cards({"__user_id": _UID, "source": "内容一"})
        assert res["ok"] is False and res["errorCode"] == "HTTP_401"


def test_registered_in_mcp_registry_and_tool_pack():
    from app.services.mcp_server import _TOOL_HANDLERS, _TOOLS
    from app.services.master_tools.tool_pack import PACKS

    assert "extract_knowledge_cards" in {tool.name for tool in _TOOLS}
    assert "extract_knowledge_cards" in _TOOL_HANDLERS
    assert "extract_knowledge_cards" in PACKS["search"]