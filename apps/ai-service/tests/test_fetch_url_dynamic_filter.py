# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""fetch_url 动态过滤（query 相关度抽段）的测试钉。

判据：
- 正文超过 max_chars 且给了 query：按相关度抽段，高相关段（哪怕在页面后部）被保留，
  总长不超 max_chars，payload 带 filtered/filter_query；
- 不给 query：保持原样前缀截断，不出现 filtered 字段；
- query 无命中：回落前缀截断（filtered 不置真）。
"""

from __future__ import annotations

import httpx
import pytest

from app.services import mcp_server as ms


class _FakeResp:
    def __init__(self, text: str, status_code: int = 200, url: str = "https://example.com/page"):
        self.status_code = status_code
        self.text = text
        self.headers = {"content-type": "text/html"}
        self.url = httpx.URL(url)

    def json(self):
        return {}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise httpx.HTTPStatusError("err", request=None, response=self)


def _fake_client_factory(text: str):
    class _FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *exc):
            return False

        async def get(self, url, **kwargs):
            return _FakeResp(text, url="https://example.com/page")

    return _FakeClient


def _stub_guards(monkeypatch: pytest.MonkeyPatch) -> None:
    import app.services.network_approval as _na
    import app.services.screenshot_service as _ss

    monkeypatch.setattr(_ss, "_validate_url_ssrf", lambda url: (True, ""))
    monkeypatch.setattr(
        _na, "evaluate_network_access_detailed", lambda url, reason=None: ("allow", None)
    )


def test_extract_relevant_chunks_prefers_matching_paragraph() -> None:
    filler = "\n\n".join(
        f"无关段落 {i}：这是一段与问题无关的填充文字，讲的是天气和风景。" * 2 for i in range(20)
    )
    target = "量子计算利用量子比特的叠加与纠缠来加速特定计算任务。"
    content = filler + "\n\n" + target + "\n\n" + filler
    text, filtered = ms._extract_relevant_chunks(content, "量子计算 是什么", 200)
    assert filtered is True
    assert "量子计算利用量子比特" in text
    assert len(text) <= 200


def test_extract_relevant_chunks_no_hit_returns_original() -> None:
    content = "苹果香蕉橘子。\n\n" + "葡萄西瓜。" * 50
    text, filtered = ms._extract_relevant_chunks(content, "火星探测器", 40)
    assert filtered is False
    assert text == content


def test_extract_relevant_chunks_short_content_untouched() -> None:
    content = "量子计算很短。"
    text, filtered = ms._extract_relevant_chunks(content, "量子计算", 100)
    assert filtered is False and text == content


async def test_fetch_url_query_filters_long_page(monkeypatch: pytest.MonkeyPatch) -> None:
    _stub_guards(monkeypatch)
    filler = "".join(f"<p>无关段落 {i} 讲的是天气和风景，与问题无关。</p>" for i in range(40))
    target = "<p>量子计算利用量子比特的叠加与纠缠来加速特定计算任务。</p>"
    html = f"<html><head><title>长页面</title></head><body>{filler}{target}{filler}</body></html>"
    monkeypatch.setattr("httpx.AsyncClient", _fake_client_factory(html))

    out = await ms._tool_fetch_url(
        {"url": "https://example.com/page", "query": "量子计算", "max_chars": 300}
    )
    assert out["ok"] is True
    assert out.get("filtered") is True
    assert out.get("filter_query") == "量子计算"
    assert "量子计算利用量子比特" in out["content"]
    assert len(out["content"]) <= 300
    assert out["truncated"] is True


async def test_fetch_url_without_query_keeps_prefix_truncation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    _stub_guards(monkeypatch)
    filler = "".join(f"<p>开头段落 {i} 的内容在这里。</p>" for i in range(40))
    target = "<p>量子计算利用量子比特的叠加与纠缠来加速特定计算任务。</p>"
    html = f"<html><head><title>长页面</title></head><body>{filler}{target}</body></html>"
    monkeypatch.setattr("httpx.AsyncClient", _fake_client_factory(html))

    out = await ms._tool_fetch_url({"url": "https://example.com/page", "max_chars": 200})
    assert out["ok"] is True
    assert "filtered" not in out
    assert len(out["content"]) <= 200
    assert "量子计算利用量子比特" not in out["content"]
    assert out["truncated"] is True