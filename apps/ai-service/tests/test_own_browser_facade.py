# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from __future__ import annotations

from types import SimpleNamespace

from app.services import own_browser as ob


def test_sync_facade_reconnects_when_shared_browser_disconnected(monkeypatch):
    calls: list[str] = []
    fresh_browser = SimpleNamespace(is_connected=lambda: True)
    fresh_shared = SimpleNamespace(browser=fresh_browser)
    fresh_ctx = SimpleNamespace(_shared=fresh_shared)
    cdp_browser = SimpleNamespace()

    def fake_connect_sync(pw, label=""):
        calls.append(label)
        return cdp_browser, fresh_ctx

    monkeypatch.setattr(ob, "connect_sync", fake_connect_sync)
    facade = ob.OwnBrowserSyncBrowser(object())
    facade._shared = SimpleNamespace(browser=SimpleNamespace(is_connected=lambda: False))

    assert facade.is_connected() is False
    ctx = facade.new_context(viewport={"width": 1440, "height": 900})

    assert calls == ["facade"]
    assert facade.is_connected() is True
    assert ctx._shared is fresh_shared
    assert facade._cdp_browser is cdp_browser


def test_sync_facade_reuses_alive_shared_context(monkeypatch):
    calls: list[str] = []
    alive_shared = SimpleNamespace(browser=SimpleNamespace(is_connected=lambda: True))

    def fake_connect_sync(pw, label=""):
        calls.append(label)
        raise AssertionError("不应重新连接仍然存活的共享浏览器")

    monkeypatch.setattr(ob, "connect_sync", fake_connect_sync)
    facade = ob.OwnBrowserSyncBrowser(object())
    facade._shared = alive_shared

    ctx = facade.new_context()

    assert calls == []
    assert facade.is_connected() is True
    assert ctx._shared is alive_shared


def test_sync_facade_close_drops_cdp_without_calling_browser_close():
    closed: list[bool] = []
    cdp_browser = SimpleNamespace(close=lambda: closed.append(True))
    facade = ob.OwnBrowserSyncBrowser(object())
    facade._shared = SimpleNamespace(browser=SimpleNamespace(is_connected=lambda: True))
    facade._cdp_browser = cdp_browser

    facade.close()

    # 不能调 cdp_browser.close():会向 WebView2 发 Browser.close,把桌面端一起关掉。
    assert closed == []
    assert facade._cdp_browser is None
    assert facade._shared is None
    assert facade.is_connected() is False


class _FakePage:
    def __init__(self, url: str) -> None:
        self.url = url
        self.closed = False

    def is_closed(self) -> bool:
        return self.closed

    def close(self) -> None:
        self.closed = True

    def on(self, *_args, **_kwargs) -> None:
        pass


def test_sync_context_reuses_dock_tab_without_closing_it():
    blank = _FakePage("about:blank")
    doubao = _FakePage("https://www.doubao.com/chat/")
    shared = SimpleNamespace(pages=[blank, doubao], new_page=lambda: (_ for _ in ()).throw(AssertionError("不应新建孤儿标签")))

    ctx = ob.OwnBrowserSyncContext(shared)
    page = ctx.new_page(reuse_existing=True)

    assert page is blank
    assert ctx.pages == [blank]
    ctx.close()
    # 借用停靠区真实标签,只解除登记,不能关闭它(否则丢预暖宿位)。
    assert blank.closed is False
    assert doubao.closed is False
    assert ctx.pages == []


def test_sync_context_default_new_page_still_closes_owned_tab():
    created = _FakePage("about:blank")
    shared = SimpleNamespace(pages=[], new_page=lambda: created)

    ctx = ob.OwnBrowserSyncContext(shared)
    page = ctx.new_page()

    assert page is created
    ctx.close()
    assert created.closed is True
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
