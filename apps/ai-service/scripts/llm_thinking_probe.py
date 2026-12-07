# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""关思考变体探测(2026-12-01 立)。

背景:号池渠道的 DeepSeek-V4.1-Flash 首字 1.8 秒但 content 为空 —— max_tokens 被
reasoning 吃光;实测带思考的通道 TTFT 5~15 秒,语音场景不可用。
本脚本对同一模型轮流试"关思考"的几种上游写法,量 TTFT 与实际正文。

用法:python scripts/llm_thinking_probe.py [模型名]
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
BASE = "http://127.0.0.1:8812/v1"
QUESTION = "用一句话说明什么是大模型。"

VARIANTS: list[tuple[str, dict]] = [
    ("baseline", {}),
    ("thinking-disabled", {"thinking": {"type": "disabled"}}),
    ("reasoning-off", {"reasoning_effort": "none"}),
    ("chat-template-off", {"chat_template_kwargs": {"thinking": False}}),
    ("budget-400", {"max_tokens": 400}),
    # LiteLLM 默认会带这个流选项来统计 usage;自建 /v1 的严格 schema 未必收。
    ("stream-options", {"stream_options": {"include_usage": True}}),
]


def load_credential() -> tuple[str, str]:
    with open(KEY_FILE, encoding="utf-8") as key_file:
        lines = [ln.strip() for ln in key_file if ln.strip()]
    return lines[0], lines[1]


async def probe(client: httpx.AsyncClient, key: str, secret: str, model: str, label: str, extra: dict) -> None:
    payload: dict = {
        "model": model,
        "messages": [
            {"role": "system", "content": "你是语音助手,口语化回答,两三句话说完。"},
            {"role": "user", "content": QUESTION},
        ],
        "stream": True,
        "max_tokens": 120,
    }
    payload.update(extra)
    t0 = time.perf_counter()
    ttft_ms: float | None = None
    text = ""
    reasoning = 0
    try:
        async with client.stream(
            "POST",
            "/chat/completions",
            json=payload,
            headers={"Authorization": f"Bearer {key}", "X-Api-Secret": secret},
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode("utf-8", "ignore")[:120]
                print(f"{label:22s} HTTP {resp.status_code} {body}")
                return
            async for line in resp.aiter_lines():
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    obj = json.loads(data)
                except ValueError:
                    continue
                delta = (obj.get("choices") or [{}])[0].get("delta") or {}
                if delta.get("reasoning_content"):
                    reasoning += len(delta["reasoning_content"])
                piece = delta.get("content") or ""
                if piece:
                    if ttft_ms is None:
                        ttft_ms = (time.perf_counter() - t0) * 1000
                    text += piece
        print(
            f"{label:22s} TTFT {('-' if ttft_ms is None else round(ttft_ms))}ms  "
            f"总 {round((time.perf_counter() - t0) * 1000)}ms  "
            f"正文 {len(text)}字 思考 {reasoning}字  {text[:36]}"
        )
    except Exception as exc:  # noqa: BLE001 - 测速脚本
        print(f"{label:22s} FAIL {type(exc).__name__}: {exc}")


async def main(model: str) -> None:
    key, secret = load_credential()
    async with httpx.AsyncClient(base_url=BASE, timeout=60.0) as client:
        for label, extra in VARIANTS:
            await probe(client, key, secret, model, label, extra)


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "DeepSeek-V4.1-Flash"))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
