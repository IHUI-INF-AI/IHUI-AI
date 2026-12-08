# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把 SSE 的每一段 delta 按时间摊开,看清「首字到底卡在思考还是卡在网络」。

立因(2026-12-01):直连链路的首响时快时慢(2.0~4.1 秒),怀疑号池上游先吐
reasoning_content(思考),正文 content 要等思考走完才到。若成立,首响的天花板
不在本机,而在"模型先想多久"——这决定要不要为语音单独挑非推理模型。

只读、只打印,不改任何产品代码。
"""

from __future__ import annotations

import asyncio
import json
import os
import sys
import time

import httpx
from pathlib import Path

# 凭据路径一律由仓库根推导，可用环境变量覆盖；禁止写死盘符（AGENTS.md §17 ⑤）。
KEY_FILE = os.environ.get("VOICE_E2E_KEY_FILE") or str(
    Path(__file__).resolve().parents[3] / ".ihui-agent" / "tmp" / "voice-e2e.key"
)
BASE = os.environ.get("IHUI_PROBE_BASE", "http://127.0.0.1:8812/v1")
MODEL = sys.argv[1] if len(sys.argv) > 1 else "DeepSeek-V4.1-Flash"
QUESTION = sys.argv[2] if len(sys.argv) > 2 else "用一句话说晚上适合做什么运动"


def _credentials() -> tuple[str, str]:
    with open(KEY_FILE, encoding="utf-8") as key_file:
        lines = [ln.strip() for ln in key_file.read().splitlines() if ln.strip()]
    if len(lines) < 2:
        raise SystemExit("voice-e2e.key 需要两行:ihui 前缀 key 与 sk 密钥")
    return lines[0], lines[1]


async def main() -> int:
    key, secret = _credentials()
    headers = {
        "Authorization": f"Bearer {key}.{secret}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }
    body = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": "你是语音助手,回答要短、口语化,一句到两句。"},
            {"role": "user", "content": QUESTION},
        ],
        "max_tokens": 300,
        "stream": True,
    }
    t0 = time.perf_counter()
    first_reason: float | None = None
    first_content: float | None = None
    reason_chars = 0
    content_chars = 0
    marks: list[str] = []
    async with httpx.AsyncClient(timeout=httpx.Timeout(120.0, connect=10.0)) as client:
        async with client.stream("POST", f"{BASE}/chat/completions", headers=headers, json=body) as resp:
            if resp.status_code != 200:
                text = (await resp.aread()).decode("utf-8", "ignore")[:300]
                print(f"上游 {resp.status_code}: {text}")
                return 1
            async for line in resp.aiter_lines():
                if not line.startswith("data:"):
                    continue
                payload = line[5:].strip()
                if payload == "[DONE]":
                    break
                try:
                    chunk = json.loads(payload)
                except json.JSONDecodeError:
                    continue
                delta = (chunk.get("choices") or [{}])[0].get("delta") or {}
                piece = delta.get("content") or ""
                think = delta.get("reasoning_content") or delta.get("reasoning") or ""
                now = round((time.perf_counter() - t0) * 1000)
                if think and first_reason is None:
                    first_reason = now
                    marks.append(f"首条思考 {now}ms")
                if piece and first_content is None:
                    first_content = now
                    marks.append(f"首条正文 {now}ms")
                reason_chars += len(think)
                content_chars += len(piece)
                if (think or piece) and len(marks) < 12:
                    tag = "思考" if think else "正文"
                    marks.append(f"{now}ms {tag}+{len(think or piece)}字")
    total = round((time.perf_counter() - t0) * 1000)
    print(f"模型 {MODEL}")
    print(f"  首条思考: {first_reason} ms")
    print(f"  首条正文: {first_content} ms   ← 这才是语音首响的真正起点")
    print(f"  思考字数: {reason_chars}  正文字数: {content_chars}  总计 {total} ms")
    if first_content and first_reason:
        print(f"  思考吃掉的等待: {first_content - first_reason} ms")
    print("  时间线:")
    for m in marks[:12]:
        print(f"    {m}")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
