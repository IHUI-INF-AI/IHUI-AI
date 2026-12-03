# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

from concurrent.futures import ThreadPoolExecutor

import pytest

from app.services.browser_hub import BrowserSession


class _FakePage:
    def __init__(self, url="about:blank"):
        self.url = url
        self._closed = False
        self._front = False
        self.gotos = []

    def title(self):
        return self.url

    def is_closed(self):
        return self._closed

    def bring_to_front(self):
        self._front = True

    def close(self):
        self._closed = True

    def goto(self, url, **kwargs):
        self.gotos.append((url, kwargs))
        self.url = url
        return None


class _FakeContext:
    def __init__(self):
        self.pages = [_FakePage()]

    def new_page(self):
        page = _FakePage()
        self.pages.append(page)
        return page


@pytest.mark.asyncio
async def test_browser_session_tab_lifecycle():
    context = _FakeContext()
    session = BrowserSession(
        session_id="tab-test",
        context=context,
        page=context.pages[0],
        executor=ThreadPoolExecutor(max_workers=1),
        main_loop=None,
    )

    tabs = await session.list_tabs()
    assert tabs["ok"] is True and tabs["total"] == 1 and tabs["activeIndex"] == 0

    new_tab = await session.new_tab("https://aihot.news/hot")
    assert new_tab["ok"] is True and new_tab["total"] == 2
    assert new_tab["activeIndex"] == 1
    assert context.pages[1].gotos[0][0] == "https://aihot.news/hot"

    switched = await session.switch_tab(0)
    assert switched["ok"] is True and switched["activeIndex"] == 0
    assert context.pages[0]._front is True

    closed = await session.close_active_tab()
    assert closed["ok"] is True and closed["total"] == 1
    assert closed["closedIndex"] == 0

    last = await session.close_active_tab()
    assert last["ok"] is False and last["errorCode"] == "LAST_TAB"


@pytest.mark.asyncio
async def test_browser_session_switch_tab_out_of_range():
    context = _FakeContext()
    session = BrowserSession(
        session_id="tab-test-2",
        context=context,
        page=context.pages[0],
        executor=ThreadPoolExecutor(max_workers=1),
        main_loop=None,
    )
    out = await session.switch_tab(2)
    assert out["ok"] is False
    assert out["errorCode"] == "TAB_INDEX_OUT_OF_RANGE"
    assert out["total"] == 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
