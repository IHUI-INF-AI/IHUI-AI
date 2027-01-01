# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

"""小浣熊每日积分浏览器领取腿回归:年度总结弹窗必须能被 aria-label 关闭钮关掉。"""

from __future__ import annotations

from typing import Any

from app.services import raccoon_daily_claim as rdc


class _CloseButton:
    def __init__(self, state: dict[str, bool]) -> None:
        self.state = state
        self.clicks = 0

    def count(self) -> int:
        return 1 if self.state["open"] else 0

    @property
    def first(self) -> _CloseButton:
        return self

    def is_visible(self) -> bool:
        return self.state["open"]

    def click(self, timeout: int = 0) -> None:
        self.clicks += 1
        self.state["open"] = False


class _Dialog:
    def __init__(self, state: dict[str, bool], button: _CloseButton) -> None:
        self.state = state
        self.button = button
        self.last_selector = ""

    def is_visible(self) -> bool:
        return self.state["open"]

    def locator(self, selector: str) -> _CloseButton:
        self.last_selector = selector
        return self.button


class _Dialogs:
    def __init__(self, state: dict[str, bool], dialog: _Dialog) -> None:
        self.state = state
        self.dialog = dialog

    def count(self) -> int:
        return 1 if self.state["open"] else 0

    def nth(self, _index: int) -> _Dialog:
        return self.dialog


class _Page:
    def __init__(self, state: dict[str, bool], dialog: _Dialog) -> None:
        self.state = state
        self.dialog = dialog
        self.waits = 0

    def locator(self, selector: str) -> Any:
        if selector.startswith('[role="dialog"]'):
            return _Dialogs(self.state, self.dialog)
        if selector == "button":
            return _NoButtons()
        raise AssertionError(f"unexpected selector: {selector}")

    def wait_for_timeout(self, _ms: int) -> None:
        self.waits += 1


class _NoButtons:
    def count(self) -> int:
        return 0

    def nth(self, _i: int) -> Any:
        raise AssertionError("no buttons")


def test_close_blocking_dialogs_clicks_aria_label_close_button() -> None:
    state = {"open": True}
    button = _CloseButton(state)
    dialog = _Dialog(state, button)
    page = _Page(state, dialog)

    closed = rdc._close_blocking_dialogs(page)  # type: ignore[arg-type]

    assert closed is True
    assert state["open"] is False
    assert button.clicks == 1
    assert "aria-label" in dialog.last_selector
    assert "关闭" in dialog.last_selector


def test_dismiss_blocking_popups_closes_dialog_even_without_text_close() -> None:
    state = {"open": True}
    button = _CloseButton(state)
    dialog = _Dialog(state, button)
    page = _Page(state, dialog)

    rdc._dismiss_blocking_popups(page)  # type: ignore[arg-type]

    assert state["open"] is False
    assert button.clicks == 1


def test_open_claim_page_prefers_url_tab_creation_over_goto() -> None:
    calls: list[tuple[str, int]] = []
    timeouts: list[int] = []

    class _OpenedPage:
        def set_default_timeout(self, value: int) -> None:
            timeouts.append(value)

    class _Ctx:
        def open_url_tab(self, url: str, *, timeout_ms: int) -> _OpenedPage:
            calls.append((url, timeout_ms))
            return _OpenedPage()

        def new_page(self, **_kwargs: Any) -> Any:
            raise AssertionError("有 open_url_tab 时不应走 new_page + goto")

    page, borrowed = rdc._open_claim_page(_Ctx())

    assert isinstance(page, _OpenedPage)
    assert borrowed is False
    assert calls == [(rdc.RACCOON_WORK_URL, 45_000)]
    assert timeouts == [12_000]
