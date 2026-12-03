# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""对比不同启动参数下 Edge 的 launch / new_page / close 耗时。"""
import asyncio
import time

EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

BASE = [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
]

FAST = BASE + [
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-sync",
    "--disable-default-apps",
    "--disable-background-networking",
    "--disable-component-extensions-with-background-pages",
    "--disable-features=TranslateUI,EdgeSidebarV2,msEdgeWebCapture",
    "--disable-breakpad",
    "--metrics-recording-only",
    "--disable-hang-monitor",
    "--disable-popup-blocking",
    "--disable-prompt-on-repost",
    "--force-color-profile=srgb",
    "--mute-audio",
]

VARIANTS = [
    ("A 当前参数 headless=True", {"headless": True, "args": BASE}),
    ("B 精简参数 headless=True", {"headless": True, "args": FAST}),
    ("C 精简参数 + headless=new", {"headless": False, "args": FAST + ["--headless=new"]}),
]


async def probe(name, kwargs):
    from playwright.async_api import async_playwright

    t0 = time.perf_counter()
    pw = await async_playwright().start()
    marks = {}
    try:
        t = time.perf_counter()
        browser = await pw.chromium.launch(executable_path=EDGE, **kwargs)
        marks["launch"] = round((time.perf_counter() - t) * 1000)

        t = time.perf_counter()
        ctx = await browser.new_context()
        marks["context"] = round((time.perf_counter() - t) * 1000)

        t = time.perf_counter()
        page = await ctx.new_page()
        marks["page"] = round((time.perf_counter() - t) * 1000)

        t = time.perf_counter()
        await page.goto("about:blank")
        marks["goto"] = round((time.perf_counter() - t) * 1000)

        t = time.perf_counter()
        page2 = await ctx.new_page()
        marks["page2"] = round((time.perf_counter() - t) * 1000)

        t = time.perf_counter()
        await browser.close()
        marks["close"] = round((time.perf_counter() - t) * 1000)
    except Exception as exc:
        marks["error"] = repr(exc)[:200]
    marks["total"] = round((time.perf_counter() - t0) * 1000)
    await pw.stop()
    print(f"{name}: {marks}", flush=True)
    return marks


async def main():
    results = []
    for name, kwargs in VARIANTS:
        r = await probe(name, kwargs)
        results.append((name, r))
        await asyncio.sleep(1)
    print("\n==== 汇总 ====", flush=True)
    for name, r in results:
        print(f"{name}: launch={r.get('launch')}ms page={r.get('page')}ms page2={r.get('page2')}ms close={r.get('close')}ms", flush=True)


asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
