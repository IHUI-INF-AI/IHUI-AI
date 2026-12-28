# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""反风控浏览器上下文工厂（2026-12-24 改为优先使用项目自有浏览器；2026-12-29 李总放宽：自有浏览器不可用时回退无头 Chromium）。

统一入口仍是 create_stealth_browser_context(account_id, platform, playwright_instance, ...)：
优先通过 app.services.own_browser 连接项目桌面端「智汇AI」的内置浏览器（WebView2 CDP）；
桌面端没开 / 内置浏览器 CDP 不可用时（OwnBrowserUnavailable），回退到 Playwright 无头
Chromium（带账号指纹上下文），让 24 小时账号保活/体检不再依赖桌面端在线。
"""
from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from app.core.logging import get_logger
from app.services.own_browser import OwnBrowserUnavailable, connect_async

from .account_profile import get_account_profile
from .stealth import apply_stealth
from .stealth_advanced import apply_advanced_stealth

logger = get_logger(__name__)

# 无头兜底 Chromium 启动参数（与 scan_login 的 _LAUNCH_ARGS 同规，反自动化特征）
_HEADLESS_LAUNCH_ARGS = [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--disable-blink-features=AutomationControlled",
]


def resolve_headless_browser_executable() -> str | None:
    """无头兜底用的浏览器可执行文件：优先环境变量 IHUI_HEADLESS_BROWSER_PATH，其次本机已装 Chrome/Chromium。

    Playwright 自带内核未安装时（本机 ms-playwright 目录为空）launch 会报 Executable doesn't exist，
    所以这里必须显式找本机 Chrome；没找到返回 None 交给 Playwright 默认行为（会报错，交给上层处理）。
    """
    env = (os.environ.get("IHUI_HEADLESS_BROWSER_PATH") or "").strip()
    candidates = [env] if env else []
    candidates += [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
    ]
    for c in candidates:
        if c and Path(c).exists():
            return c
    return None


async def create_stealth_browser_context(
    account_id: str,
    platform: str,
    playwright_instance: Any,
    headless: bool = True,
    use_persistent: bool = True,
    proxy_url: str | None = None,
) -> tuple[Any, Any]:
    """获取反风控浏览器上下文：优先项目自有浏览器（智汇AI内置浏览器），不可用时回退无头 Chromium。

    返回 (browser, context)：
    - 自有浏览器模式：browser 固定为 None（共用桌面端 profile，代理走系统代理），
      close_stealth_context 只关闭本任务新开的受控标签，不关用户的内置浏览器窗口；
    - 无头兜底模式：browser 为本次启动的无头 Chromium 实例，close_stealth_context 连浏览器一起关。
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

    try:
        browser, context = await connect_async(playwright_instance, label=f"{platform}:{account_id}")
        mode = "自有浏览器"
    except OwnBrowserUnavailable as e:
        # 2026-12-29 李总放宽:桌面端内置浏览器没开时用无头 Chromium 兜底,保活/体检
        # 不再依赖桌面端在线(此前 24 小时里桌面端关着就全是"未连接到项目自有浏览器")。
        logger.info(
            "[browser_factory] 项目自有浏览器不可用(%s)，回退无头 Chromium: account=%s",
            e, account_id,
        )
        launch_kwargs: dict[str, Any] = {
            "headless": headless,
            "args": _HEADLESS_LAUNCH_ARGS,
        }
        exe = resolve_headless_browser_executable()
        if exe:
            launch_kwargs["executable_path"] = exe
        browser = await playwright_instance.chromium.launch(**launch_kwargs)
        context = await browser.new_context(**fingerprint.to_context_options())
        mode = "无头 Chromium 兜底"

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

    logger.info("[browser_factory] %s上下文就绪: account=%s", mode, account_id)
    return browser, context


async def close_stealth_context(browser: Any, context: Any) -> None:
    """关闭反风控 context；无头兜底模式下把本次启动的 Chromium 一并关闭。"""
    try:
        await context.close()
    except Exception as e:
        logger.warning("[browser_factory] context.close 异常: %s", e)
    if browser is not None:
        try:
            await browser.close()
        except Exception as e:
            logger.warning("[browser_factory] browser.close 异常: %s", e)


__all__ = ["create_stealth_browser_context", "close_stealth_context"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
