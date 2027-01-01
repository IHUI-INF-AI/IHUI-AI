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

import json
import os
import urllib.request
from collections.abc import Sequence
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

DEFAULT_CDP_PORT = 9335


def _normalize_domain_scope(domains: Sequence[str] | None) -> tuple[str, ...]:
    """归一化平台 cookie 域白名单:小写、去前导点、去重、保序。"""
    out: list[str] = []
    for raw in domains or ():
        d = str(raw or "").strip().lower().lstrip(".").rstrip(".")
        if d and d not in out:
            out.append(d)
    return tuple(out)


def _cookie_domain_of(cookie: dict[str, Any]) -> str:
    dom = str(cookie.get("domain") or "").strip().lower().lstrip(".").rstrip(".")
    if dom:
        return dom
    url = str(cookie.get("url") or "")
    if url:
        try:
            return (urlsplit(url).hostname or "").lower()
        except Exception:  # noqa: BLE001 — URL 坏了按无域名处理
            return ""
    return ""


def cookie_in_domain_scope(cookie: dict[str, Any], domains: Sequence[str]) -> bool:
    """cookie 是否属于域白名单(相等或其子域,按点边界防 evilzhihu.com)。无白名单 = 全放行。"""
    if not domains:
        return True
    dom = _cookie_domain_of(cookie)
    if not dom:
        return False
    return any(dom == s or dom.endswith("." + s) for s in domains)


def _cookie_matches_clear_filter(cookie: dict[str, Any], filters: dict[str, Any]) -> bool:
    """对齐 Playwright clear_cookies 过滤语义:字符串精确相等,或正则(Pattern.search)。"""
    for key in ("name", "domain", "path"):
        expected = filters.get(key)
        if expected is None:
            continue
        actual = str(cookie.get(key) or "")
        if hasattr(expected, "search"):
            if not expected.search(actual):
                return False
        elif actual != str(expected):
            return False
    return True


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
    # 2026-12-29:桌面端重启后 WebView2 调试口可能只监听 ::1(实测 127.0.0.1 拒绝连接、
    # localhost 可通),而 Playwright 不认 [::1] 字面量地址;这里先探 127.0.0.1,不通再试
    # localhost(解析到 ::1),两个都不通返回原地址让上层报错。
    for base in (f"http://127.0.0.1:{port}", f"http://localhost:{port}"):
        try:
            with urllib.request.urlopen(f"{base}/json/version", timeout=0.8) as resp:
                if resp.status == 200:
                    return base
        except Exception:
            continue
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
    """OwnBrowserAsyncContext 的同步版（供 sync_playwright 调用方使用）。

    cookie_domains: 需要把读写收窄到某平台域白名单时传(扫码登录用)。共享默认
    上下文里装着用户整个内置浏览器的登录态，不清空/不整包读写，避免串站与误伤。
    """

    def __init__(
        self,
        shared: Any,
        label: str = "",
        viewport: dict[str, Any] | None = None,
        cookie_domains: Sequence[str] | None = None,
    ) -> None:
        self._shared = shared
        self._label = label
        self._viewport = viewport
        # 显式传了 cookie_domains(含空元组)= 开启平台作用域,且 fail-closed:白名单为空时
        # 宁可读写不到任何 cookie,也绝不放开成整个共享内置浏览器(误清/串读用户其它站点)。
        self._scope_enabled = cookie_domains is not None
        self._cookie_domains = _normalize_domain_scope(cookie_domains)
        self._pages: list[Any] = []
        # 2026-12-30:WebView2 通过 CDP Target.createTarget 新建的标签不在停靠区真实
        # WebView2 宿主窗口中,页面加载后渲染进程会被系统按隐藏页降优先级冻结,
        # 表现为 page.evaluate/locator 全部超时(Runtime.evaluate 无响应)。验证等任务
        # 改为复用停靠区预暖标签(about:blank / 豆包聊天页),该标签真实可见、渲染进程
        # 保持活跃;借用的标签只交由调用方使用,close() 不关闭它,留给停靠区继续用。
        self._borrowed_pages: list[Any] = []
        self._routes: list[tuple[str, Any, dict[str, Any]]] = []
        self._init_scripts: list[tuple[str | None, str | None]] = []

    def __getattr__(self, name: str) -> Any:
        return getattr(self._shared, name)

    @property
    def pages(self) -> list[Any]:
        return [*self._pages, *self._borrowed_pages]

    def _pick_reusable_dock_page(self) -> Any | None:
        """从共享内置浏览器里挑一个停靠区真实标签复用,避免 CDP 新建孤儿标签被冻结。"""
        try:
            candidates = list(getattr(self._shared, "pages", None) or [])
        except Exception:  # noqa: BLE001
            return None
        for page in candidates:
            try:
                if page.is_closed():
                    continue
                url = str(page.url or "")
                if url == "about:blank" or url.startswith("https://www.doubao.com/"):
                    return page
            except Exception:  # noqa: BLE001
                continue
        return None

    def _track_page(self, page: Any) -> None:
        """登记本任务打开的标签及其弹窗页(如微信 OAuth 弹窗),别把用户自己的标签算进来。"""
        if page not in self._pages:
            self._pages.append(page)
        try:
            page.on("popup", self._track_page)
        except Exception:  # noqa: BLE001 — 页面已关/不支持事件时仅少登记弹窗
            pass

    def _prepare_page(self, page: Any) -> Any:
        if self._viewport:
            try:
                page.set_viewport_size(self._viewport)
            except Exception:
                pass
        for script, path in self._init_scripts:
            if path:
                page.add_init_script(path=path)
            else:
                page.add_init_script(script=script or "")
        for pattern, handler, kwargs in self._routes:
            page.route(pattern, handler, **kwargs)
        return page

    def new_page(self, *, reuse_existing: bool = False) -> Any:
        page = self._pick_reusable_dock_page() if reuse_existing else None
        if page is None:
            page = self._shared.new_page()
            self._track_page(page)
        elif page not in self._borrowed_pages:
            self._borrowed_pages.append(page)
        return self._prepare_page(page)

    def _create_url_page(self, url: str, timeout_ms: int) -> Any | None:
        """经浏览器级 CDP 直接带最终地址新建标签（见 open_url_tab 说明）。"""
        shared = self._shared
        browser = getattr(shared, "browser", None)
        new_cdp = getattr(browser, "new_browser_cdp_session", None)
        expect_page = getattr(shared, "expect_page", None)
        if not callable(new_cdp) or not callable(expect_page):
            return None
        cdp = None
        try:
            cdp = new_cdp()
            with expect_page(timeout=timeout_ms) as info:
                cdp.send("Target.createTarget", {"url": url, "background": False})
            return info.value
        except Exception:  # noqa: BLE001 — 不支持/失败时由调用方回落老路径
            return None
        finally:
            if cdp is not None:
                try:
                    cdp.detach()
                except Exception:
                    pass

    def open_url_tab(
        self,
        url: str,
        *,
        timeout_ms: int = 45_000,
        wait_until: str = "domcontentloaded",
    ) -> Any:
        """带最终地址新建标签并等待加载（不要复用 about:blank 再 page.goto）。

        2027-01-02 生产实测：生产桌面端以隐藏 broker 方式运行时，复用停靠区
        about:blank 标签再 page.goto 会让该 WebView2 页面彻底卡死（导航命令不返回、
        后续 Playwright connect_over_cdp 可能连带超时）；改用浏览器级 CDP
        Target.createTarget 直接传最终 URL 新建标签，实测 0.3s 加载完成且可正常操控。
        只有在当前环境不支持该 CDP 调用时才回落老路径（如单测替身/非 WebView2）。
        """
        page = self._create_url_page(url, timeout_ms=timeout_ms)
        if page is not None:
            self._track_page(page)
            page.wait_for_load_state(wait_until, timeout=timeout_ms)
            return self._prepare_page(page)
        page = self._pick_reusable_dock_page()
        if page is None:
            page = self._shared.new_page()
            self._track_page(page)
        elif page not in self._borrowed_pages:
            self._borrowed_pages.append(page)
        page.goto(url, wait_until=wait_until, timeout=timeout_ms)
        return self._prepare_page(page)

    def _in_scope(self, cookie: dict[str, Any]) -> bool:
        """开启作用域时:只有命中域白名单的 cookie 才允许读写;白名单为空 = 全不放行。"""
        if not self._scope_enabled:
            return True
        if not self._cookie_domains:
            return False
        return cookie_in_domain_scope(cookie, self._cookie_domains)

    def cookies(self, *args: Any, **kwargs: Any) -> list[dict[str, Any]]:
        cookies = self._shared.cookies(*args, **kwargs)
        if not self._scope_enabled:
            return cookies
        return [c for c in cookies if self._in_scope(c)]

    def clear_cookies(self, **kwargs: Any) -> None:
        if not self._scope_enabled:
            return self._shared.clear_cookies(**kwargs)
        if not self._cookie_domains:
            # 显式作用域但白名单为空(平台规则缺失):宁可不清理,也绝不整库清空共享内置浏览器。
            return
        # 共享默认上下文绝不能被无过滤清空(会抹掉用户内置浏览器所有站点登录态):
        # 平台作用域内只删落在该平台域白名单里的 cookie。
        for cookie in self.cookies():
            if not _cookie_matches_clear_filter(cookie, kwargs):
                continue
            self._shared.clear_cookies(
                name=cookie.get("name"),
                domain=cookie.get("domain"),
                path=cookie.get("path") or "/",
            )

    def add_cookies(self, cookies: list[dict[str, Any]]) -> None:
        if self._scope_enabled:
            cookies = [c for c in cookies if self._in_scope(c)]
        if cookies:
            self._shared.add_cookies(cookies)

    def storage_state(self, **kwargs: Any) -> dict[str, Any]:
        if not self._scope_enabled:
            return self._shared.storage_state(**kwargs)
        # path 参数若原样漏给共享上下文,Playwright 会把用户整个内置浏览器的 cookie 写进
        # 磁盘文件(绕过过滤)⇒ 这里自己取过滤后的状态再落盘。
        path = kwargs.pop("path", None)
        state = self._shared.storage_state(**kwargs)
        cookies = [c for c in (state.get("cookies") or []) if self._in_scope(c)]
        origins: list[Any] = []
        for item in state.get("origins") or []:
            try:
                host = (urlsplit(str(item.get("origin") or "")).hostname or "").lower()
            except Exception:  # noqa: BLE001
                host = ""
            if host and any(host == s or host.endswith("." + s) for s in self._cookie_domains):
                origins.append(item)
        filtered = {**state, "cookies": cookies, "origins": origins}
        if path:
            Path(path).write_text(json.dumps(filtered, ensure_ascii=False), encoding="utf-8")
        return filtered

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
        # 借用的停靠区标签不关闭(关掉会损失桌面端预暖宿位),只解除本任务登记。
        self._borrowed_pages = []


async def connect_async(playwright_instance: Any, label: str = "") -> tuple[Any, OwnBrowserAsyncContext]:
    target = ensure_reachable()
    browser = await playwright_instance.chromium.connect_over_cdp(target)
    contexts = getattr(browser, "contexts", None) or []
    if not contexts:
        raise OwnBrowserUnavailable("项目内置浏览器没有可用页面上下文")
    return browser, OwnBrowserAsyncContext(contexts[0], label)


def connect_sync(playwright_instance: Any, label: str = "") -> tuple[Any, OwnBrowserSyncContext]:
    target = ensure_reachable()
    browser = playwright_instance.chromium.connect_over_cdp(target)
    contexts = getattr(browser, "contexts", None) or []
    if not contexts:
        raise OwnBrowserUnavailable("项目内置浏览器没有可用页面上下文")
    return browser, OwnBrowserSyncContext(contexts[0], label)


def _shared_context_alive(shared: Any) -> bool:
    """共享上下文是否还挂在活着的 CDP 连接上(桌面端重启后旧 Browser 句柄会断开)。"""
    if shared is None:
        return False
    browser = getattr(shared, "browser", None)
    if browser is None:
        return True
    probe = getattr(browser, "is_connected", None)
    if probe is None:
        return True
    try:
        return bool(probe())
    except Exception:  # noqa: BLE001 — 探活本身失败按断开处理
        return False


class OwnBrowserSyncBrowser:
    """sync_playwright Browser 形态的门面：new_context() 返回共享内置浏览器上的受控上下文包装。"""

    def __init__(self, playwright_instance: Any) -> None:
        self._pw = playwright_instance
        self._shared: Any = None
        self._cdp_browser: Any = None

    def is_connected(self) -> bool:
        return _shared_context_alive(self._shared)

    def new_context(self, **kwargs: Any) -> OwnBrowserSyncContext:
        if not _shared_context_alive(self._shared):
            self._shared = None
            self._cdp_browser = None
            cdp_browser, ctx = connect_sync(self._pw, label="facade")
            self._cdp_browser = cdp_browser
            self._shared = ctx._shared
        viewport = kwargs.get("viewport") if isinstance(kwargs.get("viewport"), dict) else None
        raw_scope = kwargs.get("cookie_domains")
        cookie_domains = raw_scope if isinstance(raw_scope, (list, tuple)) else None
        return OwnBrowserSyncContext(
            self._shared, label="facade", viewport=viewport, cookie_domains=cookie_domains
        )

    def close(self) -> None:
        # 绝不调用 cdp_browser.close():Playwright 对 connect_over_cdp 的 close 会发送
        # Browser.close,实测会把智汇AI内置浏览器连同桌面端一起关掉。这里只丢弃句柄,
        # 断开由调用方 playwright.stop() 终止驱动进程完成(驱动退出即断开 WebSocket)。
        self._shared = None
        self._cdp_browser = None


class OwnBrowserAsyncBrowser:
    """async_playwright Browser 形态的门面（对应 OwnBrowserSyncBrowser）。"""

    def __init__(self, playwright_instance: Any) -> None:
        self._pw = playwright_instance
        self._shared: Any = None
        self._cdp_browser: Any = None

    def is_connected(self) -> bool:
        return _shared_context_alive(self._shared)

    async def new_context(self, **kwargs: Any) -> OwnBrowserAsyncContext:
        if not _shared_context_alive(self._shared):
            self._shared = None
            self._cdp_browser = None
            cdp_browser, ctx = await connect_async(self._pw, label="facade")
            self._cdp_browser = cdp_browser
            self._shared = ctx._shared
        viewport = kwargs.get("viewport") if isinstance(kwargs.get("viewport"), dict) else None
        return OwnBrowserAsyncContext(self._shared, label="facade", viewport=viewport)

    async def close(self) -> None:
        # 与同步门面同理:不能对 connect_over_cdp 的 Browser 调 close,否则会关掉
        # 整个桌面端内置浏览器;由调用方 await playwright.stop() 断开连接。
        self._shared = None
        self._cdp_browser = None


__all__ = [
    "DEFAULT_CDP_PORT",
    "OwnBrowserUnavailable",
    "OwnBrowserAsyncContext",
    "OwnBrowserSyncContext",
    "OwnBrowserSyncBrowser",
    "OwnBrowserAsyncBrowser",
    "cdp_url",
    "cookie_in_domain_scope",
    "ensure_reachable",
    "connect_async",
    "connect_sync",
]
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
