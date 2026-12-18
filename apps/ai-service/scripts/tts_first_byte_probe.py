# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""edge-tts 首字节探针:把"首响"拆成两层看。

背景:自测里第一段 19 字合成花了 2298 毫秒,整段 61 字才 2552 毫秒 —— 说明耗时大头
不在字数,而在"每次 Communicate 都要新建一条到微软服务的 WebSocket"。这条脚本连跑
同一句话四次,量清楚冷启动成本,以及短句相对长句的真实收益。

只回答一个问题:把首段切得更短,首字节能不能真的提前?能提前多少?

用法:
    apps/ai-service/.venv/Scripts/python.exe scripts/tts_first_byte_probe.py
"""

from __future__ import annotations

import asyncio
import time

import edge_tts

VOICE = "zh-CN-XiaoxiaoNeural"
SHORT = "你好,我在这儿。"          # 8 字:首段能切到的极限附近
LONG = "晚上适合做轻度有氧,比如快走二十分钟。"  # 21 字:当前 split 规则下单段常见长度
ROUNDS = 4


async def first_byte_ms(text: str) -> tuple[int | None, int]:
    """返回(首个音频块到达的毫秒数, 首块字节数);没有音频时 (None, 0)。"""
    communicate = edge_tts.Communicate(text, voice=VOICE)
    t0 = time.perf_counter()
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            return int((time.perf_counter() - t0) * 1000), len(chunk["data"])
    return None, 0


async def full_ms(text: str) -> int:
    communicate = edge_tts.Communicate(text, voice=VOICE)
    t0 = time.perf_counter()
    async for chunk in communicate.stream():
        if chunk.get("type") == "audio":
            pass
    return int((time.perf_counter() - t0) * 1000)


async def main() -> int:
    print(f"voice={VOICE} 轮数={ROUNDS}")
    print("")
    print("=== 短句(8 字)===")
    short_first: list[int] = []
    for i in range(ROUNDS):
        first, size = await first_byte_ms(SHORT)
        short_first.append(first or -1)
        print(f"  第 {i + 1} 次: 首字节 {first} ms / 首块 {size} 字节")
    print("")
    print("=== 长句(21 字)===")
    long_first: list[int] = []
    for i in range(ROUNDS):
        first, size = await first_byte_ms(LONG)
        long_first.append(first or -1)
        print(f"  第 {i + 1} 次: 首字节 {first} ms / 首块 {size} 字节")
    print("")
    warm_short = short_first[1:]
    warm_long = long_first[1:]
    print("=== 结论口径 ===")
    print(f"  短句首字节: 首次 {short_first[0]} ms,预热后均值 {sum(warm_short) // max(1, len(warm_short))} ms")
    print(f"  长句首字节: 首次 {long_first[0]} ms,预热后均值 {sum(warm_long) // max(1, len(warm_long))} ms")
    if short_first[0] > 0 and long_first[0] > 0:
        print(f"  首段切短可省(首次对比): {long_first[0] - short_first[0]} ms")
    t = await full_ms(SHORT)
    print(f"  短句整段总耗时: {t} ms")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
