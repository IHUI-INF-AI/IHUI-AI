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
    @patch("app.services.publish.anti_risk.browser_factory.apply_advanced_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.apply_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.get_account_profile")
    @patch("app.services.publish.anti_risk.browser_factory.connect_async", new_callable=AsyncMock)
    async def test_connects_own_browser_only(
        self, mock_connect, mock_get_profile, mock_stealth, mock_adv
    ):
        mock_get_profile.return_value = _make_mock_profile()
        mock_context = MagicMock(name="own_context")
        mock_connect.return_value = (None, mock_context)
        pw = MagicMock()
        pw.chromium.launch = AsyncMock()
        pw.chromium.launch_persistent_context = AsyncMock()

        browser, context = await create_stealth_browser_context(
            account_id="csdn_test", platform="csdn", playwright_instance=pw
        )

        assert browser is None
        assert context is mock_context
        mock_connect.assert_awaited_once()
        pw.chromium.launch.assert_not_awaited()
        pw.chromium.launch_persistent_context.assert_not_awaited()
        mock_stealth.assert_awaited_once_with(mock_context, 12345)
        mock_adv.assert_awaited_once_with(mock_context, "csdn_test")

    @patch("app.services.publish.anti_risk.browser_factory.apply_advanced_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.apply_stealth", new_callable=AsyncMock)
    @patch("app.services.publish.anti_risk.browser_factory.get_account_profile")
    @patch("app.services.publish.anti_risk.browser_factory.connect_async", new_callable=AsyncMock)
    async def test_numeric_account_id_normalized(
        self, mock_connect, mock_get_profile, mock_stealth, mock_adv
    ):
        mock_get_profile.return_value = _make_mock_profile()
        mock_connect.return_value = (None, MagicMock())
        await create_stealth_browser_context(account_id="22", platform="youtube", playwright_instance=MagicMock())
        assert mock_get_profile.call_args.args[0] == "youtube_db22"

    @patch("app.services.publish.anti_risk.browser_factory.get_account_profile")
    @patch("app.services.publish.anti_risk.browser_factory.connect_async", new_callable=AsyncMock)
    async def test_own_browser_unavailable_propagates(self, mock_connect, mock_get_profile):
        mock_get_profile.return_value = _make_mock_profile()
        mock_connect.side_effect = OwnBrowserUnavailable("请先打开智汇AI桌面端")
        with pytest.raises(OwnBrowserUnavailable):
            await create_stealth_browser_context(account_id="a1", platform="csdn", playwright_instance=MagicMock())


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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
