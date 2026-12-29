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

import asyncio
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
    """获取反风控浏览器上下文：默认本机无头 Chromium（不弹窗、不碰桌面端内置浏览器）。

    2026-12-29 铁律修正：发布/体检/续期等所有自动化一律用无头 Chromium（本机 Chrome
    --headless，独立进程无窗口），**禁止**再走智汇AI内置浏览器的 CDP new_page ——
    内置浏览器是停靠层 WebView2，CDP 新建的 page target 会被桌面端呈现成独立浏览器
    窗口（违反「禁止任何独立浏览器窗口」铁律 2026-12-20 立）。
    仅当本机找不到可用的无头内核时，才回退项目自有浏览器（可能弹窗，尽力避免）。

    返回 (browser, context)：无头模式 browser 为本次启动的 Chromium 实例（close 时一并关），
    自有浏览器回退模式 browser 为 None。
    """
    account_id = str(account_id or "").strip()
    if platform and account_id.isdigit():
        account_id = f"{platform}_db{account_id}"

    # 仅保留账号画像用于指纹种子与设备图谱，不再创建/使用外部浏览器 user_data_dir。
    profile = get_account_profile(account_id, platform)
    fingerprint = profile.fingerprint
    exe = resolve_headless_browser_executable()
    launch_kwargs: dict[str, Any] = {"headless": headless, "args": _HEADLESS_LAUNCH_ARGS}
    if exe:
        launch_kwargs["executable_path"] = exe

    if exe:
        logger.info(
            "[browser_factory] 使用本机无头 Chromium(不弹窗): account=%s platform=%s exe=%s seed=%d",
            account_id, platform, exe, fingerprint.fingerprint_seed,
        )
        browser = await playwright_instance.chromium.launch(**launch_kwargs)
        context = await browser.new_context(**fingerprint.to_context_options())
        mode = "无头 Chromium"
    else:
        logger.info(
            "[browser_factory] 本机无无头内核，回退项目自有浏览器: account=%s platform=%s",
            account_id, platform,
        )
        try:
            browser, context = await connect_async(playwright_instance, label=f"{platform}:{account_id}")
            mode = "自有浏览器"
        except OwnBrowserUnavailable:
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
    """关闭反风控 context；无头兜底模式下把本次启动的 Chromium 一并关闭。

    2026-12-29:关闭加硬超时 —— Playwright 在探针被 wait_for 取消/浏览器无响应时
    close() 可能永久挂起，导致 180s 体检超时后协程仍退不出去(实测手工探针挂 40 分钟
    不返回、占住 worker)。超时即放弃等待，交给进程回收兜底。
    """
    try:
        await asyncio.wait_for(context.close(), timeout=8)
    except Exception as e:
        logger.warning("[browser_factory] context.close 异常/超时: %s", e)
    if browser is not None:
        try:
            await asyncio.wait_for(browser.close(), timeout=8)
        except Exception as e:
            logger.warning("[browser_factory] browser.close 异常/超时: %s", e)


__all__ = ["create_stealth_browser_context", "close_stealth_context"]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
