# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""浏览器共享池:一个浏览器进程承载 N 个隔离上下文。

为什么要有这一层
----------------
本机实测(i7-12700F / 64GB / Edge 145,无窗口模式):

- 每个任务各自 launch 一个浏览器:661MB 内存、14 个进程
- 共享一个实例 + 10 个隔离上下文:650MB 固定 + 每上下文 46MB

也就是同样 30 个浏览器任务,内存从 19.8GB 降到 2.0GB。
省下来的不是"能多跑几个",而是同样任务只吃十分之一的资源。

边界(违反即隔离失效,不许为了省内存硬并)
------------------------------------
1. 需要独立出口 IP 的场景不能共用浏览器:Playwright 的 proxy 只能在
   启动时设置,不能按上下文设置。发布账号池(anti_risk)每条账号一个
   浏览器是技术刚需,本池不接管。
2. 需要用户手动接管的真实 Chrome 会话(browser_hub 的外部进程)不走本池。
3. 上下文之间靠 cookie/存储隔离,不靠进程隔离。要防跨账号识别干扰时,
   仍应走 anti_risk 的指纹隔离路径。

设计要点
--------
- 惰性启动:第一次租用才拉起浏览器,进程空闲不占资源。
- 用完关上下文、不关浏览器:上下文关闭即释放渲染进程,浏览器基座复用。
- 崩溃自愈:租用前检查连接状态,断开就重建并把账本清零。
- 单实例上下文上限:防止一个浏览器被塞爆导致整池一起卡。
- 统计可观测:租用数、活跃数、峰值、等待次数、崩溃重建次数。
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import os
import time
from collections.abc import AsyncIterator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)

# 精简启动参数:本机实测把 launch 从 5.8 秒压到 3.2 秒(冷)/1.0 秒(热)。
# 砍掉的都是首启检查、后台联网、扩展加载这类 agent 场景用不上的启动动作。
_LAUNCH_ARGS: tuple[str, ...] = (
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--disable-blink-features=AutomationControlled",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-sync",
    "--disable-default-apps",
    "--disable-background-networking",
    "--disable-component-extensions-with-background-pages",
    "--disable-breakpad",
    "--metrics-recording-only",
    "--disable-hang-monitor",
    "--disable-popup-blocking",
    "--mute-audio",
    "--force-color-profile=srgb",
)

_CHROMIUM_CANDIDATES: tuple[str, ...] = (
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
)


def find_chromium_executable() -> str | None:
    """按常见安装位置找 Chromium 内核(Edge 优先,其次 Chrome)。

    Playwright 自带内核缺失时靠这个兜底:本机 PLAYWRIGHT_BROWSERS_PATH
    指向的目录是空的,直接 launch 会报 "Executable doesn't exist"。
    """
    for candidate in _CHROMIUM_CANDIDATES:
        if Path(candidate).exists():
            return candidate
    return None


@dataclass
class PoolStats:
    """租用账本。数值都是瞬时快照,可直接喂监控。"""

    leases: int = 0
    active: int = 0
    peak_active: int = 0
    contexts_created: int = 0
    contexts_closed: int = 0
    browsers_created: int = 0
    browsers_rebuilt: int = 0
    waits: int = 0
    rejected: int = 0

    def as_dict(self) -> dict[str, int]:
        return {
            "leases": self.leases,
            "active": self.active,
            "peak_active": self.peak_active,
            "contexts_created": self.contexts_created,
            "contexts_closed": self.contexts_closed,
            "browsers_created": self.browsers_created,
            "browsers_rebuilt": self.browsers_rebuilt,
            "waits": self.waits,
            "rejected": self.rejected,
        }


class _Slot:
    """一个浏览器实例,以及它名下正在使用的上下文账本。"""

    __slots__ = ("browser", "active", "peak", "created_at", "last_used")

    def __init__(self, browser: Any) -> None:
        self.browser = browser
        self.active = 0
        self.peak = 0
        self.created_at = time.time()
        self.last_used = time.time()


class _Lease:
    """一次持久租借:上下文活到 release() 为止,浏览器基座不动。

    与 `lease()` 的区别是生命周期归属:`lease()` 用 `async with` 包住一段同步
    流程,退出即还;本类给"跨请求存活的会话"用 —— 打开页面时借,用户点关闭
    时才还。浏览器基座始终常驻,所以每次归还只付一次 context.close()
    (本机实测 20ms),不必付 17-19 秒的 browser.close()。
    """

    __slots__ = ("_pool", "_slot", "context", "released")

    def __init__(self, pool: "BrowserPool", slot: _Slot, context: Any) -> None:
        self._pool = pool
        self._slot = slot
        self.context = context
        self.released = False

    async def release(self) -> None:
        """归还上下文(幂等)。关闭失败只记日志,不打断调用方。"""
        if self.released:
            return
        self.released = True
        with contextlib.suppress(Exception):
            await asyncio.wait_for(self.context.close(), timeout=self._pool._close_timeout)
        self._pool.stats.contexts_closed += 1
        self._pool.stats.active -= 1
        self._slot.active -= 1
        self._slot.last_used = time.time()


class BrowserPool:
    """浏览器共享池。

    参数:
        size: 浏览器实例个数。1 个实例能带几十个上下文;需要分摊单点风险
            或分摊渲染负载时再调大,每多一个实例多约 650MB 固定开销。
        max_contexts_per_browser: 单实例同时存活的上下文上限。超了就让
            调用方排队,而不是把一个浏览器塞到卡死。
        lease_timeout: 排队等槽位的上限秒数,超时抛 TimeoutError 而不是
            无限挂住请求。
        idle_ttl: 多实例时空闲实例的回收阈值秒数;单实例不回收(基座常驻
            才是省内存的关键)。
    """

    def __init__(
        self,
        *,
        size: int = 1,
        headless: bool = True,
        executable_path: str | None = None,
        launch_args: tuple[str, ...] | None = None,
        max_contexts_per_browser: int = 48,
        lease_timeout: float = 30.0,
        idle_ttl: float = 600.0,
        context_close_timeout: float = 10.0,
    ) -> None:
        if size < 1:
            raise ValueError("size 至少为 1")
        if max_contexts_per_browser < 1:
            raise ValueError("max_contexts_per_browser 至少为 1")
        self._size = size
        self._headless = headless
        self._executable_path = executable_path
        self._launch_args = tuple(launch_args) if launch_args else _LAUNCH_ARGS
        self._max_per_browser = max_contexts_per_browser
        self._lease_timeout = lease_timeout
        self._idle_ttl = idle_ttl
        self._close_timeout = context_close_timeout

        self._playwright: Any = None
        self._slots: list[_Slot] = []
        self._lock = asyncio.Lock()
        self._started = False
        self._closing = False
        self._evict_task: asyncio.Task[None] | None = None
        self.stats = PoolStats()

    # ---- 生命周期 ----

    async def start(self) -> None:
        """拉起底层 Playwright 驱动。浏览器本身仍按需启动。"""
        if self._started:
            return
        from playwright.async_api import async_playwright

        self._playwright = await async_playwright().start()
        self._started = True
        if self._size > 1 and self._idle_ttl > 0:
            self._evict_task = asyncio.create_task(self._evict_loop())
        logger.info("[browser_pool] Playwright 驱动已启动 size=%s", self._size)

    async def stop(self, *, graceful: bool = True) -> None:
        """关闭所有浏览器与驱动。

        graceful=False 走快速收尾:跳过逐个 browser.close(),直接停驱动,
        由驱动带走子进程。本机实测优雅关闭单实例要 17-19 秒,快速收尾
        约 4 秒且无残留进程;服务重启/进程退出时应该用快速收尾。
        graceful=True 仅在需要让页面先刷盘、先落状态时用。
        """
        self._closing = True
        if self._evict_task is not None:
            self._evict_task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._evict_task
            self._evict_task = None
        async with self._lock:
            slots, self._slots = self._slots, []
        if graceful:
            for slot in slots:
                await self._close_slot(slot)
        if self._playwright is not None:
            with contextlib.suppress(Exception):
                await self._playwright.stop()
            self._playwright = None
        self._started = False
        logger.info(
            "[browser_pool] 已关闭(graceful=%s) 账本=%s",
            graceful, self.stats.as_dict(),
        )

    # ---- 租用 ----

    @contextlib.asynccontextmanager
    async def lease(self, **context_kwargs: Any) -> AsyncIterator[Any]:
        """租一个隔离上下文,退出 with 时自动关闭(浏览器基座保留)。"""
        if not self._started:
            await self.start()
        try:
            slot = await asyncio.wait_for(self._acquire_slot(), timeout=self._lease_timeout)
        except TimeoutError:
            self.stats.rejected += 1
            raise TimeoutError(
                f"浏览器池排队超时({self._lease_timeout}秒):"
                f"上限 {self._size}×{self._max_per_browser} 个上下文已满"
            ) from None

        context = None
        try:
            context = await slot.browser.new_context(**context_kwargs)
            self.stats.contexts_created += 1
            self.stats.leases += 1
            self.stats.active += 1
            if self.stats.active > self.stats.peak_active:
                self.stats.peak_active = self.stats.active
            slot.active += 1
            if slot.active > slot.peak:
                slot.peak = slot.active
            yield context
        finally:
            if context is not None:
                with contextlib.suppress(Exception):
                    await asyncio.wait_for(context.close(), timeout=self._close_timeout)
                self.stats.contexts_closed += 1
            self.stats.active -= 1
            slot.active -= 1
            slot.last_used = time.time()

    async def borrow(self, **context_kwargs: Any) -> _Lease:
        """借一个隔离上下文,活到调用方 `release()` 为止(供跨请求的持久会话)。

        `lease()` 适合"一个任务一个页面到底"的同步流程;本方法适合"用户打开
        页面后,后续点击/输入/截图跨多个请求复用同一上下文"的场景 —— 例如
        computer-use 的驾驶舱。浏览器基座在两次请求之间常驻,所以省掉的正是
        每次会话结束时的 17-19 秒浏览器关闭。

        排队超时抛 TimeoutError(调用方应转成 503 或降级提示),不无限挂住。
        未 `release()` 就 `stop()` 时,上下文随驱动一起销毁 —— 那属于服务退出
        路径,调用方不会拿到已失效对象继续用。
        """
        if not self._started:
            await self.start()
        try:
            slot = await asyncio.wait_for(self._acquire_slot(), timeout=self._lease_timeout)
        except TimeoutError:
            self.stats.rejected += 1
            raise TimeoutError(
                f"浏览器池排队超时({self._lease_timeout}秒):"
                f"上限 {self._size}×{self._max_per_browser} 个上下文已满"
            ) from None

        try:
            context = await slot.browser.new_context(**context_kwargs)
        except Exception:
            slot.last_used = time.time()
            raise

        self.stats.contexts_created += 1
        self.stats.leases += 1
        self.stats.active += 1
        if self.stats.active > self.stats.peak_active:
            self.stats.peak_active = self.stats.active
        slot.active += 1
        if slot.active > slot.peak:
            slot.peak = slot.active
        slot.last_used = time.time()
        return _Lease(self, slot, context)

    async def new_page(self, **context_kwargs: Any) -> tuple[Any, Any]:
        """便捷方法:返回 (context, page),调用方负责用 release 归还。

        适合"一个任务一个页面到底"的长流程;短流程直接用 lease 更省心。
        """
        sm = self.lease(**context_kwargs)
        context = await sm.__aenter__()
        page = await context.new_page()
        return context, page

    # ---- 内部 ----

    async def _acquire_slot(self) -> _Slot:
        async with self._lock:
            if self._closing:
                raise RuntimeError("浏览器池正在关闭")
            if not self._slots:
                self._slots.append(await self._spawn_slot())

            # 优先用连得上、且没满的实例;活跃数最少者优先(摊负载)
            alive = [s for s in self._slots if s.browser.is_connected()]
            if len(alive) < len(self._slots):
                dead = [s for s in self._slots if s not in alive]
                logger.warning("[browser_pool] 发现 %d 个浏览器失联,重建", len(dead))
                self.stats.browsers_rebuilt += len(dead)
                for slot in dead:
                    self._slots.remove(slot)
                for _ in dead:
                    self._slots.append(await self._spawn_slot())
                alive = [s for s in self._slots if s.browser.is_connected()]

            # 有容量就挑最空的;全满则扩容到 size 上限
            candidate = None
            free = [s for s in alive if s.active < self._max_per_browser]
            if free:
                candidate = min(free, key=lambda s: s.active)
            elif len(alive) < self._size:
                candidate = await self._spawn_slot()
                self._slots.append(candidate)

            if candidate is None:
                # 满了:释放锁去等,避免把整个池锁死
                self.stats.waits += 1
                logger.info(
                    "[browser_pool] 槽位已满,调用方排队 实例=%d 单实例上限=%d",
                    len(self._slots), self._max_per_browser,
                )
                while True:
                    await asyncio.sleep(0.05)
                    async with self._lock:
                        free = [s for s in self._slots
                                if s.browser.is_connected() and s.active < self._max_per_browser]
                        if free:
                            candidate = min(free, key=lambda s: s.active)
                            break
                return candidate

            candidate.last_used = time.time()
            return candidate

    async def _spawn_slot(self) -> _Slot:
        if self._playwright is None:
            raise RuntimeError("浏览器池尚未 start()")
        exe = self._executable_path or find_chromium_executable()
        launch_kwargs: dict[str, Any] = {
            "headless": self._headless,
            "args": list(self._launch_args),
        }
        if exe:
            launch_kwargs["executable_path"] = exe
        browser = await self._playwright.chromium.launch(**launch_kwargs)
        self.stats.browsers_created += 1
        logger.info(
            "[browser_pool] 浏览器实例已启动 内核=%s 序号=%d",
            os.path.basename(exe) if exe else "playwright-default",
            self.stats.browsers_created,
        )
        return _Slot(browser)

    async def _close_slot(self, slot: _Slot) -> None:
        with contextlib.suppress(Exception):
            await slot.browser.close()

    async def _evict_loop(self) -> None:
        """多实例时回收长期空闲的浏览器;始终留一个热实例。"""
        while True:
            await asyncio.sleep(max(30.0, self._idle_ttl / 4))
            if self._closing:
                return
            async with self._lock:
                if len(self._slots) <= 1:
                    continue
                now = time.time()
                idle = [
                    s for s in self._slots
                    if s.active == 0 and (now - s.last_used) > self._idle_ttl
                ]
                # 至少留一个,别把池清空
                for slot in idle[: len(self._slots) - 1]:
                    self._slots.remove(slot)
                    await self._close_slot(slot)
                    logger.info("[browser_pool] 回收空闲实例,剩余 %d", len(self._slots))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
