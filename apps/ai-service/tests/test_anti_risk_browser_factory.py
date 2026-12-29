# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""browser_factory 单元测试（2026-12-24 改为自有浏览器后）。

验证：只连接项目自有浏览器（own_browser.connect_async），不再调用
chromium.launch / launch_persistent_context / 系统 Chrome 查找；反检测脚本仍注入；
close_stealth_context 只关闭本任务标签，不关用户内置浏览器。
"""
from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.services.own_browser import OwnBrowserUnavailable
from app.services.publish.anti_risk.browser_factory import (
    close_stealth_context,
    create_stealth_browser_context,
)


def _make_mock_profile(seed: int = 12345) -> MagicMock:
    fp = MagicMock()
    fp.fingerprint_seed = seed
    fp.platform = "Win32"
    fp.viewport = {"width": 1920, "height": 1080}
    profile = MagicMock()
    profile.fingerprint = fp
    profile.proxy = None
    return profile


class TestCreateStealthBrowserContext:
    @patch("app.services.publish.anti_risk.browser_factory.resolve_headless_browser_executable", return_value="C:/Chrome/chrome.exe")
    @patch("app.services.publish.anti_risk.browser_factory.apply_advanced_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.apply_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.get_account_profile")
    @patch("app.services.publish.anti_risk.browser_factory.connect_async", new_callable=AsyncMock)
    async def test_uses_headless_chromium_not_window(
        self, mock_connect, mock_get_profile, mock_stealth, mock_adv, mock_exe
    ):
        """2026-12-29 铁律：自动化默认走本机无头 Chromium（无窗口），
        不得再连智汇AI内置浏览器 CDP（CDP new_page 会弹独立浏览器窗口）。"""
        profile = _make_mock_profile()
        profile.fingerprint.to_context_options.return_value = {"locale": "zh-CN"}
        mock_get_profile.return_value = profile
        pw = MagicMock()
        headless_browser = MagicMock(name="headless_browser")
        headless_context = MagicMock(name="headless_ctx")
        headless_browser.new_context = AsyncMock(return_value=headless_context)
        pw.chromium.launch = AsyncMock(return_value=headless_browser)

        browser, context = await create_stealth_browser_context(
            account_id="csdn_test", platform="csdn", playwright_instance=pw
        )

        assert browser is headless_browser
        assert context is headless_context
        mock_connect.assert_not_awaited()
        pw.chromium.launch.assert_awaited_once()
        kw = pw.chromium.launch.await_args.kwargs
        assert kw.get("headless") is True
        assert kw.get("executable_path") == "C:/Chrome/chrome.exe"
        headless_browser.new_context.assert_awaited_once_with(locale="zh-CN")
        mock_stealth.assert_awaited_once_with(headless_context, 12345)
        mock_adv.assert_awaited_once_with(headless_context, "csdn_test")

    @patch("app.services.publish.anti_risk.browser_factory.resolve_headless_browser_executable", return_value="C:/Chrome/chrome.exe")
    @patch("app.services.publish.anti_risk.browser_factory.apply_advanced_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.apply_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.get_account_profile")
    @patch("app.services.publish.anti_risk.browser_factory.connect_async", new_callable=AsyncMock)
    async def test_numeric_account_id_normalized(
        self, mock_connect, mock_get_profile, mock_stealth, mock_adv, mock_exe
    ):
        profile = _make_mock_profile()
        profile.fingerprint.to_context_options.return_value = {}
        mock_get_profile.return_value = profile
        pw = MagicMock()
        b = MagicMock()
        b.new_context = AsyncMock(return_value=MagicMock())
        pw.chromium.launch = AsyncMock(return_value=b)
        await create_stealth_browser_context(account_id="22", platform="youtube", playwright_instance=pw)
        assert mock_get_profile.call_args.args[0] == "youtube_db22"

    @patch("app.services.publish.anti_risk.browser_factory.resolve_headless_browser_executable", return_value=None)
    @patch("app.services.publish.anti_risk.browser_factory.apply_advanced_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.apply_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.get_account_profile")
    @patch("app.services.publish.anti_risk.browser_factory.connect_async", new_callable=AsyncMock)
    async def test_no_local_headless_exe_falls_back_to_own_browser(
        self, mock_connect, mock_get_profile, mock_stealth, mock_adv, mock_exe
    ):
        """本机找不到无头内核时才回退项目自有浏览器(此前行为)。"""
        mock_get_profile.return_value = _make_mock_profile()
        mock_context = MagicMock(name="own_context")
        mock_connect.return_value = (None, mock_context)
        pw = MagicMock()
        pw.chromium.launch = AsyncMock()

        browser, context = await create_stealth_browser_context(
            account_id="a1", platform="csdn", playwright_instance=pw
        )

        assert browser is None
        assert context is mock_context
        mock_connect.assert_awaited_once()
        pw.chromium.launch.assert_not_awaited()


class TestCloseStealthContext:
    async def test_closes_context_only(self):
        context = MagicMock()
        context.close = AsyncMock()
        await close_stealth_context(None, context)
        context.close.assert_awaited_once()

    async def test_close_exception_not_raised(self):
        context = MagicMock()
        context.close = AsyncMock(side_effect=RuntimeError("boom"))
        await close_stealth_context(None, context)

    async def test_closes_launched_browser_too(self):
        """无头兜底模式：context 与本次启动的 Chromium 一并关闭。"""
        context = MagicMock()
        context.close = AsyncMock()
        browser = MagicMock()
        browser.close = AsyncMock()
        await close_stealth_context(browser, context)
        context.close.assert_awaited_once()
        browser.close.assert_awaited_once()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
