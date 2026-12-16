# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""web_search 多后端兜底回归(2026-12-16 立)。

背景:本机直连 DuckDuckGo 实测 ConnectTimeout,旧实现只认 DuckDuckGo Lite,
每次调用空等 10s 后返回空错误串;fc-golden-007 连续 5 次 web_search 全失败,
触发 doom loop。这里钉住:连接层不可达时降级 360/百度/必应并短时跳过主后端,
且非连接类异常不被兜底掩盖。
"""

from __future__ import annotations

import time

import httpx
import pytest

from app.services import mcp_server as mcp


_SO360_HTML = """
<ul class="result">
  <li class="res-list">
    <h3><a href="https://tianqi.so.com/weather/101060101">长春天气预报_15天</a></h3>
    <p>今天 12/16 多云 -14~-4℃</p>
  </li>
</ul>
"""

_BAIDU_HTML = """
<div class="result c-container" id="1">
  <h3><a href="http://www.baidu.com/link?url=abc">长春天气预报15天_中国天气网</a></h3>
  <span class="content-right_8Zs40">长春 2026/12/16 多云 -4/-10℃</span>
</div>
"""

_BING_HTML = """
<li class="b_algo">
  <h2><a href="https://example.com/weather">Changchun weather</a></h2>
  <div class="b_caption"><p class="b_lineclamp2">Today -4C, cloudy.</p></div>
</li>
"""


def _result(name: str) -> list[dict[str, str]]:
    return [{"title": name, "url": f"https://example.com/{name}", "snippet": "ok"}]


def test_parse_so360_search_html() -> None:
    out = mcp._parse_so360_search_html(_SO360_HTML, 5)
    assert len(out) == 1
    assert out[0]["title"] == "长春天气预报_15天"
    assert out[0]["url"] == "https://tianqi.so.com/weather/101060101"
    assert "-14~-4℃" in out[0]["snippet"]


def test_parse_baidu_search_html() -> None:
    out = mcp._parse_baidu_search_html(_BAIDU_HTML, 5)
    assert len(out) == 1
    assert out[0]["title"] == "长春天气预报15天_中国天气网"
    assert out[0]["url"].startswith("http://www.baidu.com/link?url=")
    assert "-10℃" in out[0]["snippet"]


def test_parse_bing_search_html() -> None:
    out = mcp._parse_bing_search_html(_BING_HTML, 5)
    assert len(out) == 1
    assert out[0]["title"] == "Changchun weather"
    assert out[0]["url"] == "https://example.com/weather"
    assert "cloudy" in out[0]["snippet"]


@pytest.mark.asyncio
async def test_provider_chain_falls_back_on_unreachable_and_skips_ddg(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(mcp, "_ddg_down_until", 0.0)
    ddg_calls = 0

    async def _ddg_timeout(client, query, max_results):
        nonlocal ddg_calls
        ddg_calls += 1
        raise httpx.ConnectTimeout("")

    async def _so360_ok(client, query, max_results):
        return _result("so360")

    monkeypatch.setattr(mcp, "_search_ddg_lite_once", _ddg_timeout)
    monkeypatch.setattr(mcp, "_search_so360_once", _so360_ok)

    first, backend, fallback = await mcp._search_one_provider_chain(object(), "q", 5)
    assert first[0]["title"] == "so360"
    assert backend == "so360"
    assert "ConnectTimeout" in fallback
    assert mcp._ddg_down_until > time.monotonic()

    # 短时熔断:第二次直接走兜底,不再空等 DuckDuckGo 超时
    second, backend2, _ = await mcp._search_one_provider_chain(object(), "q2", 5)
    assert second[0]["title"] == "so360"
    assert backend2 == "so360"
    assert ddg_calls == 1


@pytest.mark.asyncio
async def test_provider_chain_tries_next_fallback_when_first_returns_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(mcp, "_ddg_down_until", 0.0)

    async def _ddg_timeout(client, query, max_results):
        raise httpx.ConnectTimeout("")

    async def _so360_captcha(client, query, max_results):
        return []

    async def _baidu_ok(client, query, max_results):
        return _result("baidu")

    monkeypatch.setattr(mcp, "_search_ddg_lite_once", _ddg_timeout)
    monkeypatch.setattr(mcp, "_search_so360_once", _so360_captcha)
    monkeypatch.setattr(mcp, "_search_baidu_once", _baidu_ok)

    out, backend, fallback = await mcp._search_one_provider_chain(object(), "q", 5)
    assert out[0]["title"] == "baidu"
    assert backend == "baidu"
    assert "duckduckgo" in fallback


@pytest.mark.asyncio
async def test_provider_chain_does_not_mask_non_connection_error(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(mcp, "_ddg_down_until", 0.0)
    called = 0

    async def _ddg_boom(client, query, max_results):
        raise RuntimeError("ddg down")

    async def _should_not_call(client, query, max_results):
        nonlocal called
        called += 1
        return _result("fallback")

    monkeypatch.setattr(mcp, "_search_ddg_lite_once", _ddg_boom)
    monkeypatch.setattr(mcp, "_search_so360_once", _should_not_call)

    with pytest.raises(RuntimeError, match="ddg down"):
        await mcp._search_one_provider_chain(object(), "q", 5)
    assert called == 0


@pytest.mark.asyncio
async def test_tool_web_search_exposes_backend_and_fallback_shape(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _chain(client, query, max_results):
        return _result("x"), "so360", "duckduckgo:ConnectTimeout"

    monkeypatch.setattr(mcp, "_search_one_provider_chain", _chain)
    out = await mcp._tool_web_search({"query": "长春天气", "max_results": 3})
    assert out["ok"] is True
    assert out["backend"] == "so360"
    assert out["fallbackFrom"] == "duckduckgo:ConnectTimeout"
    assert out["total"] == 1


@pytest.mark.asyncio
async def test_tool_search_web_failure_has_nonempty_error_and_code(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _chain(client, query, max_results):
        raise httpx.ConnectTimeout("")

    monkeypatch.setattr(mcp, "_search_one_provider_chain", _chain)
    out = await mcp._tool_search_web({"query": "q"})
    assert out["ok"] is False
    assert out["error"] == "ConnectTimeout"
    assert out["errorCode"] == "SEARCH_UNREACHABLE"
    assert out["message"].strip()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
