# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""项目自有浏览器接入层（2026-12-24 立）.

全项目自动化、验证、保活统一只允许使用项目桌面端「智汇AI」的内置浏览器
（Tauri WebView2，本机 CDP 调试端口）。禁止自动发现或启动系统 Chrome / Edge /
Playwright / Puppeteer 自带 Chromium。连不上时直接抛 OwnBrowserUnavailable，
由调用方用业务中文提示“请先打开智汇AI内置浏览器”，绝不偷偷换别的浏览器。

这是项目自有浏览器连接的唯一出口：其它模块不得再自己拼 CDP 地址或找 Chrome。
"""
from __future__ import annotations

import os
import urllib.request
from pathlib import Path
from typing import Any

DEFAULT_CDP_PORT = 9335


class OwnBrowserUnavailable(RuntimeError):
    """项目自有内置浏览器不可用（未启动 / 调试口未开）。"""


def cdp_url() -> str:
    """解析项目内置浏览器 CDP 地址：环境变量优先，其次桌面端调试端口文件。"""
    explicit = (os.environ.get("IHUI_OWN_BROWSER_CDP_URL") or "").strip()
    if explicit:
        return explicit.rstrip("/")
    port = (os.environ.get("IHUI_WEBVIEW_DEBUG_PORT") or "").strip()
    if not port.isdigit():
        port = ""
    if not port:
        base = os.environ.get("LOCALAPPDATA") or ""
        if base:
            f = Path(base) / "com.ihui.desktop" / "webview-debug-port.txt"
            try:
                raw = f.read_text(encoding="utf-8").strip()
                if raw.isdigit():
                    port = raw
            except OSError:
                pass
    port = port or str(DEFAULT_CDP_PORT)
    return f"http://127.0.0.1:{port}"


def ensure_reachable(url: str | None = None, timeout: float = 1.5) -> str:
    """探活项目内置浏览器，不可用时抛业务中文错误。"""
    target = (url or cdp_url()).rstrip("/")
    try:
        with urllib.request.urlopen(f"{target}/json/version", timeout=timeout) as resp:
            if resp.status != 200:
                raise OwnBrowserUnavailable(f"项目内置浏览器未就绪（HTTP {resp.status}）")
    except OwnBrowserUnavailable:
        raise
    except Exception as exc:  # noqa: BLE001
        raise OwnBrowserUnavailable(
            f"未连接到项目自有浏览器（智汇AI内置浏览器）：{target}，请先打开智汇AI桌面端并打开内置浏览器"
        ) from exc
    return target


class OwnBrowserAsyncContext:
    """把默认共享上下文包装成 Playwright BrowserContext 形态.

    WebView2 CDP 不支持 Browser.newContext()（Target.createBrowserContext
    返回 Not allowed），只能在默认上下文里开新标签。为不干扰用户已开的标签：
    - new_page() 只创建并记录本任务自己的标签；close() 只关这些标签；
    - route()/add_init_script() 只作用于本任务新开的标签，不污染用户标签；
    - cookies 等读写委托给内置浏览器同一份 profile（账号登录态本来就在里面）。
    """

    def __init__(self, shared: Any, label: str = "", viewport: dict[str, Any] | None = None) -> None:
        self._shared = shared
        self._label = label
        self._viewport = viewport
        self._pages: list[Any] = []
        self._routes: list[tuple[str, Any, dict[str, Any]]] = []
        self._init_scripts: list[tuple[str | None, str | None]] = []

    def __getattr__(self, name: str) -> Any:
        return getattr(self._shared, name)

    @property
    def pages(self) -> list[Any]:
        return list(self._pages)

    async def new_page(self) -> Any:
        page = await self._shared.new_page()
        if self._viewport:
            try:
                await page.set_viewport_size(self._viewport)
            except Exception:
                pass
        self._pages.append(page)
        for script, path in self._init_scripts:
            if path:
                await page.add_init_script(path=path)
            else:
                await page.add_init_script(script=script or "")
        for pattern, handler, kwargs in self._routes:
            await page.route(pattern, handler, **kwargs)
        return page

    async def route(self, url: str, handler: Any, **kwargs: Any) -> None:
        self._routes.append((url, handler, kwargs))
        for page in self._pages:
            await page.route(url, handler, **kwargs)

    async def unroute(self, url: str, handler: Any | None = None) -> None:
        self._routes = [
            item for item in self._routes
            if not (item[0] == url and (handler is None or item[1] is handler))
        ]
        for page in self._pages:
            try:
                if handler is None:
                    await page.unroute(url)
                else:
                    await page.unroute(url, handler)
            except Exception:
                pass

    async def add_init_script(self, script: str | None = None, path: str | None = None) -> None:
        self._init_scripts.append((script, path))
        for page in self._pages:
            if path:
                await page.add_init_script(path=path)
            else:
                await page.add_init_script(script=script or "")

    async def close(self) -> None:
        pages, self._pages = self._pages, []
        for page in pages:
            try:
                await page.close()
            except Exception:
                pass


class OwnBrowserSyncContext:
    """OwnBrowserAsyncContext 的同步版（供 sync_playwright 调用方使用）。"""

    def __init__(self, shared: Any, label: str = "", viewport: dict[str, Any] | None = None) -> None:
        self._shared = shared
        self._label = label
        self._viewport = viewport
        self._pages: list[Any] = []
        self._routes: list[tuple[str, Any, dict[str, Any]]] = []
        self._init_scripts: list[tuple[str | None, str | None]] = []

    def __getattr__(self, name: str) -> Any:
        return getattr(self._shared, name)

    @property
    def pages(self) -> list[Any]:
        return list(self._pages)

    def new_page(self) -> Any:
        page = self._shared.new_page()
        if self._viewport:
            try:
                page.set_viewport_size(self._viewport)
            except Exception:
                pass
        self._pages.append(page)
        for script, path in self._init_scripts:
            if path:
                page.add_init_script(path=path)
            else:
                page.add_init_script(script=script or "")
        for pattern, handler, kwargs in self._routes:
            page.route(pattern, handler, **kwargs)
        return page

    def route(self, url: str, handler: Any, **kwargs: Any) -> None:
        self._routes.append((url, handler, kwargs))
        for page in self._pages:
            page.route(url, handler, **kwargs)

    def unroute(self, url: str, handler: Any | None = None) -> None:
        self._routes = [
            item for item in self._routes
            if not (item[0] == url and (handler is None or item[1] is handler))
        ]
        for page in self._pages:
            try:
                if handler is None:
                    page.unroute(url)
                else:
                    page.unroute(url, handler)
            except Exception:
                pass

    def add_init_script(self, script: str | None = None, path: str | None = None) -> None:
        self._init_scripts.append((script, path))
        for page in self._pages:
            if path:
                page.add_init_script(path=path)
            else:
                page.add_init_script(script=script or "")

    def close(self) -> None:
        pages, self._pages = self._pages, []
        for page in pages:
            try:
                page.close()
            except Exception:
                pass


async def connect_async(playwright_instance: Any, label: str = "") -> tuple[None, OwnBrowserAsyncContext]:
    target = ensure_reachable()
    browser = await playwright_instance.chromium.connect_over_cdp(target)
    contexts = getattr(browser, "contexts", None) or []
    if not contexts:
        raise OwnBrowserUnavailable("项目内置浏览器没有可用页面上下文")
    return None, OwnBrowserAsyncContext(contexts[0], label)


def connect_sync(playwright_instance: Any, label: str = "") -> tuple[None, OwnBrowserSyncContext]:
    target = ensure_reachable()
    browser = playwright_instance.chromium.connect_over_cdp(target)
    contexts = getattr(browser, "contexts", None) or []
    if not contexts:
        raise OwnBrowserUnavailable("项目内置浏览器没有可用页面上下文")
    return None, OwnBrowserSyncContext(contexts[0], label)


class OwnBrowserSyncBrowser:
    """sync_playwright Browser 形态的门面：new_context() 返回共享内置浏览器上的受控上下文包装。"""

    def __init__(self, playwright_instance: Any) -> None:
        self._pw = playwright_instance
        self._shared: Any = None

    def is_connected(self) -> bool:
        return self._shared is not None

    def new_context(self, **kwargs: Any) -> OwnBrowserSyncContext:
        if self._shared is None:
            _, ctx = connect_sync(self._pw, label="facade")
            self._shared = ctx._shared
        viewport = kwargs.get("viewport") if isinstance(kwargs.get("viewport"), dict) else None
        return OwnBrowserSyncContext(self._shared, label="facade", viewport=viewport)

    def close(self) -> None:
        # 只断开自有浏览器连接，不关闭桌面端内置浏览器。
        self._shared = None


class OwnBrowserAsyncBrowser:
    """async_playwright Browser 形态的门面（对应 OwnBrowserSyncBrowser）。"""

    def __init__(self, playwright_instance: Any) -> None:
        self._pw = playwright_instance
        self._shared: Any = None

    def is_connected(self) -> bool:
        return self._shared is not None

    async def new_context(self, **kwargs: Any) -> OwnBrowserAsyncContext:
        if self._shared is None:
            _, ctx = await connect_async(self._pw, label="facade")
            self._shared = ctx._shared
        viewport = kwargs.get("viewport") if isinstance(kwargs.get("viewport"), dict) else None
        return OwnBrowserAsyncContext(self._shared, label="facade", viewport=viewport)

    async def close(self) -> None:
        self._shared = None


__all__ = [
    "DEFAULT_CDP_PORT",
    "OwnBrowserUnavailable",
    "OwnBrowserAsyncContext",
    "OwnBrowserSyncContext",
    "OwnBrowserSyncBrowser",
    "OwnBrowserAsyncBrowser",
    "cdp_url",
    "ensure_reachable",
    "connect_async",
    "connect_sync",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
