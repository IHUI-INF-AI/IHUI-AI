# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""浏览器共享池压测:同一批任务,独立实例 vs 共享池。

用法:
    python scripts/bench_browser_pool.py standalone 10
    python scripts/bench_browser_pool.py pool 10

计时口径按真实业务算:
- 独立模式:一个任务一个浏览器,launch 与 close 都算进这个任务(业务上必须关)。
- 池模式:任务只算"租上下文 + 建页 + 关上下文",浏览器常驻不关;
  池退出时的收尾单独计时,属于服务生命周期成本,不摊到任务上。
"""

from __future__ import annotations

import asyncio
import json
import sys
import time
from pathlib import Path

import psutil

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
ARGS = (
    "--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu",
    "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    "--disable-sync", "--disable-default-apps", "--disable-background-networking",
    "--disable-component-extensions-with-background-pages",
    "--disable-breakpad", "--metrics-recording-only",
    "--disable-hang-monitor", "--disable-popup-blocking",
    "--mute-audio", "--force-color-profile=srgb",
)
PROC_NAMES = ("msedge.exe", "chrome.exe")

_peak_procs = 0
_peak_mem = 0
_baseline_mem = 0
_baseline_procs = 0
_stop = None


def snapshot() -> tuple[int, int]:
    count = 0
    total = 0
    for proc in psutil.process_iter(["name", "memory_info"]):
        try:
            if (proc.info["name"] or "").lower() in PROC_NAMES:
                count += 1
                total += proc.info["memory_info"].rss
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return count, total


async def sampler() -> None:
    global _peak_procs, _peak_mem
    while _stop is not None and not _stop.is_set():
        procs, mem = snapshot()
        if procs > _peak_procs:
            _peak_procs = procs
        if mem > _peak_mem:
            _peak_mem = mem
        await asyncio.sleep(0.2)


async def run_standalone(n: int) -> dict:
    """每个任务一个浏览器:launch 与 close 都算任务成本。"""
    from playwright.async_api import async_playwright

    t0 = time.perf_counter()
    pw = await async_playwright().start()

    async def one() -> None:
        b = await pw.chromium.launch(headless=True, executable_path=EDGE, args=list(ARGS))
        c = await b.new_context()
        pg = await c.new_page()
        await pg.goto("about:blank")
        await c.close()
        await b.close()

    await asyncio.gather(*[one() for _ in range(n)])
    task_ms = (time.perf_counter() - t0) * 1000

    t1 = time.perf_counter()
    await pw.stop()
    shutdown_ms = (time.perf_counter() - t1) * 1000
    return {"taskMs": round(task_ms), "shutdownMs": round(shutdown_ms)}


async def run_pool(n: int) -> dict:
    """全部任务共用一个浏览器:任务里不出现 launch/close。"""
    from app.services.browser_pool import BrowserPool

    pool = BrowserPool(
        size=1,
        headless=True,
        executable_path=EDGE,
        launch_args=ARGS,
        max_contexts_per_browser=max(n, 8),
    )
    t0 = time.perf_counter()
    await pool.start()

    async def one() -> None:
        async with pool.lease() as ctx:
            pg = await ctx.new_page()
            await pg.goto("about:blank")
            await pg.close()

    await asyncio.gather(*[one() for _ in range(n)])
    task_ms = (time.perf_counter() - t0) * 1000

    stats = pool.stats.as_dict()
    t1 = time.perf_counter()
    await pool.stop(graceful=False)
    shutdown_ms = (time.perf_counter() - t1) * 1000
    return {"taskMs": round(task_ms), "shutdownMs": round(shutdown_ms), "pool_stats": stats}


async def main() -> None:
    global _peak_procs, _peak_mem, _baseline_mem, _baseline_procs, _stop

    mode = sys.argv[1] if len(sys.argv) > 1 else "pool"
    n = int(sys.argv[2]) if len(sys.argv) > 2 else 10

    _baseline_procs, _baseline_mem = snapshot()
    _stop = asyncio.Event()
    task = asyncio.create_task(sampler())

    result = await (run_pool(n) if mode == "pool" else run_standalone(n))

    _stop.set()
    await task

    mem_delta = max(0, _peak_mem - _baseline_mem)
    result.update({
        "mode": mode,
        "concurrency": n,
        "perTaskMs": round(result["taskMs"] / n),
        "peakBrowserProcesses": _peak_procs,
        "procDelta": max(0, _peak_procs - _baseline_procs),
        "peakBrowserMemMB": round(_peak_mem / 1048576, 1),
        "baselineBrowserMemMB": round(_baseline_mem / 1048576, 1),
        "memDeltaMB": round(mem_delta / 1048576, 1),
        "memPerTaskMB": round(mem_delta / 1048576 / n, 1),
    })
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
