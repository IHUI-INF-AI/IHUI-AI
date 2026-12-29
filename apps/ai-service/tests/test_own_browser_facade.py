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


def test_sync_facade_close_disconnects_cdp_browser_without_closing_remote():
    closed: list[bool] = []
    cdp_browser = SimpleNamespace(close=lambda: closed.append(True))
    facade = ob.OwnBrowserSyncBrowser(object())
    facade._shared = SimpleNamespace(browser=SimpleNamespace(is_connected=lambda: True))
    facade._cdp_browser = cdp_browser

    facade.close()

    assert closed == [True]
    assert facade._cdp_browser is None
    assert facade._shared is None
    assert facade.is_connected() is False