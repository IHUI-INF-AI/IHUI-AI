# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""流式首 token 测速(2026-12-01 立)。

用途:语音链路选模型 —— 首响由"上游出第一个字"决定,非流式总时长没有参考价值。
直接打本机号池反代网关(默认 127.0.0.1:8812 /v1),逐模型量 TTFT 与总时长。

用法:
    python scripts/llm_ttft_probe.py                       # 用内置候选
    python scripts/llm_ttft_probe.py DeepSeek-V4.1-Flash   # 指定模型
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

DEFAULT_MODELS = [
    "DeepSeek-V4.1-Flash",
    "DeepSeek-V4-Pro-Official",
    "Doubao-Seed-Code",
    "@cf/zai-org/glm-4.7-flash",
]


def load_credential() -> tuple[str, str]:
    with open(KEY_FILE, encoding="utf-8") as key_file:
        lines = [ln.strip() for ln in key_file if ln.strip()]
    if len(lines) < 2:
        raise SystemExit(f"凭据文件不完整: {KEY_FILE}")
    return lines[0], lines[1]


async def probe(client: httpx.AsyncClient, key: str, secret: str, model: str) -> dict:
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": "你是语音助手,口语化回答,两三句话说完。"},
            {"role": "user", "content": QUESTION},
        ],
        "stream": True,
        "max_tokens": 120,
    }
    t0 = time.perf_counter()
    ttft_ms: float | None = None
    first_text = ""
    try:
        async with client.stream(
            "POST",
            "/chat/completions",
            json=payload,
            headers={"Authorization": f"Bearer {key}", "X-Api-Secret": secret},
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode("utf-8", "ignore")[:160]
                return {"model": model, "error": f"HTTP {resp.status_code} {body}"}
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
                piece = delta.get("content") or ""
                if piece:
                    if ttft_ms is None:
                        ttft_ms = (time.perf_counter() - t0) * 1000
                    first_text += piece
        return {
            "model": model,
            "ttft_ms": None if ttft_ms is None else round(ttft_ms),
            "total_ms": round((time.perf_counter() - t0) * 1000),
            "chars": len(first_text),
            "sample": first_text[:40],
        }
    except Exception as exc:  # noqa: BLE001 - 测速脚本,异常即结果
        return {"model": model, "error": f"{type(exc).__name__}: {exc}"}


async def main(models: list[str]) -> None:
    key, secret = load_credential()
    async with httpx.AsyncClient(base_url=BASE, timeout=60.0) as client:
        for model in models:
            result = await probe(client, key, secret, model)
            if "error" in result:
                print(f"{model:32s} FAIL {result['error']}")
                continue
            print(
                f"{model:32s} TTFT {result['ttft_ms']}ms  总 {result['total_ms']}ms  "
                f"{result['chars']}字  {result['sample']}"
            )


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:] or DEFAULT_MODELS))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
