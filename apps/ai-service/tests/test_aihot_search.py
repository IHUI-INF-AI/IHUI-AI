# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AIHOT 新版查询腿：URL 白名单、成功 Markdown、410 迁移提示。"""

from __future__ import annotations

from typing import Any

import httpx
import pytest

from app.services.aihot_search import build_aihot_url, query_aihot


def test_build_aihot_url_only_fixed_paths() -> None:
    assert build_aihot_url("search", "Kimi K3", "24h") == (
        "https://aihot.news/api/v1/agent/search?q=Kimi%20K3",
        None,
    )
    assert build_aihot_url("latest", "", "7d") == (
        "https://aihot.news/api/v1/agent/latest?window=7d",
        None,
    )
    assert build_aihot_url("hot", "", "24h")[0].endswith("/hot")
    assert build_aihot_url("daily", "", "24h")[0].endswith("/daily")
    assert build_aihot_url("unknown", "", "24h")[1]


class _FakeResponse:
    def __init__(self, status_code: int, text: str) -> None:
        self.status_code = status_code
        self.text = text


class _FakeClient:
    response = _FakeResponse(200, "# AIHOT OK")

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        pass

    async def __aenter__(self) -> _FakeClient:
        return self

    async def __aexit__(self, *args: Any) -> None:
        return None

    async def get(self, url: str) -> _FakeResponse:
        self.last_url = url
        return self.response


@pytest.mark.asyncio
async def test_query_aihot_returns_markdown(monkeypatch: pytest.MonkeyPatch) -> None:
    _FakeClient.response = _FakeResponse(200, "# AIHOT OK\n\nKimi 相关")
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)
    result = await query_aihot(action="search", query="Kimi")
    assert result["ok"] is True
    assert result["content"].startswith("# AIHOT OK")
    assert result["source"] == "aihot.news"
    assert result["trust"] == "untrusted_external"


@pytest.mark.asyncio
async def test_query_aihot_410_is_structured(monkeypatch: pytest.MonkeyPatch) -> None:
    _FakeClient.response = _FakeResponse(
        410,
        '{"title":"Skill retired","detail":"请更新 AIHOT Skill"}',
    )
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)
    result = await query_aihot(action="latest")
    assert result["ok"] is False
    assert result["errorCode"] == "AIHOT_HTTP_410"
    assert "更新" in result["error"]


@pytest.mark.asyncio
async def test_query_aihot_truncates_long_markdown(monkeypatch: pytest.MonkeyPatch) -> None:
    _FakeClient.response = _FakeResponse(200, "x" * 30_000)
    monkeypatch.setattr(httpx, "AsyncClient", _FakeClient)
    result = await query_aihot(action="hot")
    assert result["ok"] is True
    assert result["truncated"] is True
    assert len(result["content"]) == 20_000
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
