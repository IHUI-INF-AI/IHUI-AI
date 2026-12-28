# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import pytest

from app.services import mcp_server
from app.services.browser_hub import _resolve_locator


class _FakeLocator:
    def __init__(self, selector: str, count: int) -> None:
        self.selector = selector
        self._count = count

    @property
    def first(self):
        return self

    def count(self) -> int:
        return self._count


class _FakePage:
    def __init__(self) -> None:
        self.lookups = []

    def locator(self, selector: str) -> _FakeLocator:
        self.lookups.append(selector)
        return _FakeLocator(selector, 1 if selector == "#site-search" else 0)


def test_resolve_locator_prefers_matching_bare_id():
    page = _FakePage()
    locator = _resolve_locator(page, "site-search")
    assert locator.selector == "#site-search"
    assert page.lookups == ["#site-search"]


def test_resolve_locator_keeps_explicit_selector():
    page = _FakePage()
    locator = _resolve_locator(page, "input[name=q]")
    assert locator.selector == "input[name=q]"
    assert page.lookups == ["input[name=q]"]


class _FakeSession:
    def __init__(self) -> None:
        self.viewport = {"width": 1280, "height": 720}
        self.calls = []

    async def navigate(self, url, wait_until="domcontentloaded", timeout=30000):
        self.calls.append(("navigate", url, wait_until, timeout))
        return {"url": url, "title": "AIHOT", "status": 200}

    async def click_selector(self, selector, **kwargs):
        self.calls.append(("click", selector, kwargs))
        return {"ok": True, "url": "https://aihot.news/", "title": "AIHOT"}

    async def fill_selector(self, selector, text, **kwargs):
        self.calls.append(("fill", selector, text, kwargs))
        return {"ok": True, "value": text, "url": "https://aihot.news/", "title": "AIHOT"}

    async def scroll_page(self, direction, **kwargs):
        self.calls.append(("scroll", direction, kwargs))
        return {"ok": True, "scrollY": 400, "url": "https://aihot.news/", "title": "AIHOT"}

    async def select_option_selector(self, selector, value, **kwargs):
        self.calls.append(("select", selector, value, kwargs))
        return {"ok": True, "selected": [value], "url": "https://aihot.news/", "title": "AIHOT"}

    async def extract_dom(self, selector, **kwargs):
        self.calls.append(("extract_dom", selector, kwargs))
        return {
            "ok": True, "count": 2, "truncated": False,
            "nodes": [{"tag": "a", "text": "AIHOT"}],
            "url": "https://aihot.news/", "title": "AIHOT",
        }

    async def new_tab(self, url=None):
        self.calls.append(("new_tab", url))
        return {"ok": True, "activeIndex": 1, "total": 2}

    async def switch_tab(self, index):
        self.calls.append(("switch_tab", index))
        return {"ok": True, "activeIndex": index, "total": 2}

    async def close_active_tab(self):
        self.calls.append(("close_tab",))
        return {"ok": False, "errorCode": "LAST_TAB"}


class _FakeHub:
    def __init__(self, session=None):
        self.session = session
        self.created = []

    def get_session(self, session_id, owner_user_id=None):
        return self.session

    async def create_session(self, **kwargs):
        self.created.append(kwargs)
        self.session = _FakeSession()
        return self.session


@pytest.fixture
def fake_hub(monkeypatch):
    hub = _FakeHub()
    import app.services.browser_hub as browser_hub

    monkeypatch.setattr(browser_hub, "hub", hub)
    return hub


@pytest.mark.asyncio
async def test_browser_hub_fallback_navigates_without_extension(fake_hub):
    out = await mcp_server._browser_hub_fallback(
        "navigate", {"url": "https://aihot.news", "waitUntil": "networkidle0"}, "user-1", "chat-1"
    )
    assert out is not None
    assert out["ok"] is True
    assert out["fallback"] == "browser_hub"
    assert out["sessionId"] == "mcp-browser-user-1"
    assert out["result"]["success"] is True
    assert fake_hub.created[0]["owner_user_id"] == "user-1"
    assert fake_hub.session.calls[0][2] == "networkidle"


@pytest.mark.asyncio
async def test_browser_hub_fallback_click_and_type(fake_hub):
    click = await mcp_server._browser_hub_fallback(
        "click_element", {"selector": "#submit", "count": 2}, "user-1"
    )
    assert click is not None and click["ok"] is True
    assert fake_hub.session.calls[-1][0] == "click"

    type_out = await mcp_server._browser_hub_fallback(
        "type_text", {"selector": "input[name=q]", "text": "AIHOT"}, "user-1"
    )
    assert type_out is not None and type_out["ok"] is True
    assert fake_hub.session.calls[-1][0] == "fill"


@pytest.mark.asyncio
async def test_browser_hub_fallback_returns_none_for_unsupported_action(fake_hub):
    out = await mcp_server._browser_hub_fallback("foo_bar", {}, "user-1")
    assert out is None


@pytest.mark.asyncio
async def test_browser_hub_fallback_new_switch_close_tab(fake_hub):
    new_tab = await mcp_server._browser_hub_fallback(
        "new_tab", {"url": "https://aihot.news/hot"}, "user-1"
    )
    assert new_tab is not None and new_tab["ok"] is True
    assert fake_hub.session.calls[-1] == ("new_tab", "https://aihot.news/hot")

    switched = await mcp_server._browser_hub_fallback(
        "switch_tab", {"index": 0}, "user-1"
    )
    assert switched is not None and switched["ok"] is True
    assert fake_hub.session.calls[-1] == ("switch_tab", 0)

    closed = await mcp_server._browser_hub_fallback("close_tab", {}, "user-1")
    assert closed is not None and closed["ok"] is False
    assert closed["errorCode"] == "LAST_TAB"
    assert fake_hub.session.calls[-1] == ("close_tab",)


@pytest.mark.asyncio
async def test_browser_hub_fallback_missing_selector_is_explicit_error(fake_hub):
    out = await mcp_server._browser_hub_fallback("click_element", {}, "user-1")
    assert out is not None
    assert out["ok"] is False
    assert out["errorCode"] == "MISSING_PARAMS"


@pytest.mark.asyncio
async def test_browser_hub_fallback_scroll_normalizes_chinese_direction(fake_hub):
    out = await mcp_server._browser_hub_fallback(
        "scroll", {"direction": "向下", "amount": 400}, "user-1"
    )
    assert out is not None and out["ok"] is True
    assert fake_hub.session.calls[-1][0] == "scroll"
    assert fake_hub.session.calls[-1][1] == "down"


@pytest.mark.asyncio
async def test_browser_hub_fallback_scroll_accepts_delta_y(fake_hub):
    out = await mcp_server._browser_hub_fallback(
        "scroll", {"deltaY": 400}, "user-1"
    )
    assert out is not None and out["ok"] is True
    assert fake_hub.session.calls[-1][1] == "down"
    assert fake_hub.session.calls[-1][2]["amount"] == 400


@pytest.mark.asyncio
async def test_browser_hub_fallback_select_option(fake_hub):
    out = await mcp_server._browser_hub_fallback(
        "select_option", {"selector": "#city", "value": "长春"}, "user-1"
    )
    assert out is not None and out["ok"] is True
    assert fake_hub.session.calls[-1][0] == "select"


@pytest.mark.asyncio
async def test_browser_hub_fallback_extract_dom(fake_hub):
    out = await mcp_server._browser_hub_fallback(
        "extract_dom", {"selector": "body", "maxNodes": 10}, "user-1"
    )
    assert out is not None and out["ok"] is True
    assert out["result"]["count"] == 2
    assert fake_hub.session.calls[-1][0] == "extract_dom"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
