# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""反风控浏览器上下文工厂（2026-12-24 改为只使用项目自有浏览器）。

统一入口仍是 create_stealth_browser_context(account_id, platform, playwright_instance, ...)，
但内部不再自动拉起系统 Chrome / Edge / Playwright 自带 Chromium：统一通过
app.services.own_browser 连接项目桌面端「智汇AI」的内置浏览器（WebView2 CDP），
在内置浏览器默认 profile 里开受控标签，账号 Cookie 继续通过 add_cookies 投递。
连不上自有浏览器时抛 OwnBrowserUnavailable，由上层转成中文业务提示。
"""
from __future__ import annotations

from typing import Any

from app.core.logging import get_logger
from app.services.own_browser import connect_async

from .account_profile import get_account_profile
from .stealth import apply_stealth
from .stealth_advanced import apply_advanced_stealth

logger = get_logger(__name__)


async def create_stealth_browser_context(
    account_id: str,
    platform: str,
    playwright_instance: Any,
    headless: bool = True,
    use_persistent: bool = True,
    proxy_url: str | None = None,
) -> tuple[Any, Any]:
    """连接项目自有浏览器（智汇AI内置浏览器）并返回反风控上下文。

    参数保留以兼容既有适配器；headless/use_persistent/proxy_url 在自有浏览器
    模式下不再用于拉起浏览器（内置浏览器共用桌面端 profile，代理走系统代理）。
    返回 (None, context)：browser 固定为 None，close_stealth_context 只关闭
    本任务新开的受控标签，不关闭用户自己的内置浏览器窗口与标签。
    """
    account_id = str(account_id or "").strip()
    if platform and account_id.isdigit():
        account_id = f"{platform}_db{account_id}"

    # 仅保留账号画像用于指纹种子与设备图谱，不再创建/使用外部浏览器 user_data_dir。
    profile = get_account_profile(account_id, platform)
    fingerprint = profile.fingerprint
    logger.info(
        "[browser_factory] 连接项目自有浏览器: account=%s platform=%s seed=%d",
        account_id, platform, fingerprint.fingerprint_seed,
    )

    browser, context = await connect_async(playwright_instance, label=f"{platform}:{account_id}")
    await apply_stealth(context, fingerprint.fingerprint_seed)
    await apply_advanced_stealth(context, account_id)

    try:
        from .cross_account_guard import get_instance as get_cross_guard
        cross_guard = get_cross_guard()
        await cross_guard.async_record_device_binding(
            account_id=account_id,
            fingerprint=fingerprint,
            proxy=profile.proxy,
        )
    except Exception as e:
        logger.warning("[browser_factory] 设备图谱绑定记录失败(不阻塞): %s", e)

    logger.info("[browser_factory] 自有浏览器上下文就绪: account=%s", account_id)
    return browser, context


async def close_stealth_context(browser: Any, context: Any) -> None:
    """关闭反风控 context（只关闭本任务开的内置浏览器标签）。"""
    try:
        await context.close()
    except Exception as e:
        logger.warning("[browser_factory] context.close 异常: %s", e)


__all__ = ["create_stealth_browser_context", "close_stealth_context"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
