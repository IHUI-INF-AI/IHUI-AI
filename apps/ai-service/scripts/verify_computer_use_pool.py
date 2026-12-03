# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""验证 computer-use 池化路径:多用户共用一个浏览器基座、各自上下文隔离。

判据:
1. 两个用户各自拿到自己的 Page,互不相同;
2. 第二个用户不再新建浏览器进程组(基座复用);
3. 关掉一个用户,基座仍在,另一个用户的页面还能用;
4. 退出收口后浏览器进程回落到起点。
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import psutil

from app.routers import computer_use as cu


def browser_procs() -> int:
    count = 0
    for proc in psutil.process_iter(["name"]):
        try:
            if (proc.info["name"] or "").lower() in ("msedge.exe", "chrome.exe"):
                count += 1
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return count


def browser_detail() -> list[str]:
    """列出当前浏览器进程的命令行片段,供残留分析。"""
    detail: list[str] = []
    for proc in psutil.process_iter(["name", "cmdline"]):
        try:
            if (proc.info["name"] or "").lower() in ("msedge.exe", "chrome.exe"):
                cmd = " ".join(proc.info["cmdline"] or [])
                kind = "main"
                for token in ("--type=renderer", "--type=gpu-process", "--type=crashpad-handler",
                              "--type=utility", "--type=broker"):
                    if token in cmd:
                        kind = token.replace("--type=", "")
                        break
                detail.append(f"{proc.pid}:{kind}")
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            pass
    return detail


async def main() -> None:
    base = browser_procs()
    print(f"起点浏览器进程: {base}")

    page_a = await cu._ensure_page("verify-a")
    await page_a.goto("about:blank")
    page_b = await cu._ensure_page("verify-b")
    await page_b.goto("about:blank")

    mid = browser_procs()
    print(f"两用户建页后: {mid} （增量 {mid - base}）")
    print(f"池账本: {cu._get_pool().stats.as_dict()}")
    print(f"A/B 是不同页面: {page_a is not page_b}")

    await cu._close_page("verify-a")
    after_close = browser_procs()
    print(f"关 A 后进程: {after_close}（基座仍在: {after_close > base}）")
    print(f"B 仍可用: {not page_b.is_closed()} url={page_b.url}")

    result = await cu.close_all_sessions()
    print(f"退出收口: {result}")
    await asyncio.sleep(1)
    end = browser_procs()
    print(f"收尾后进程: {end}（起点 {base}，残留 {end - base}）")
    if end > base:
        print(f"残留明细: {browser_detail()}")
    print(f"会话表: {cu._sessions}")


if __name__ == "__main__":
    asyncio.run(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
