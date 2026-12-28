#!/usr/bin/env python3
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""把当前工具面的文档向量固化到 tool_search_data，供生产混合检索只算 query 向量。

工具面变化后重跑：
  python scripts/build_tool_embeddings.py --provider nvidia --model nvidia/nemotron-3.5-embed-1b
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np
import requests
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.services.mcp_server import mcp_server  # noqa: E402

DATA = ROOT / "app" / "services" / "tool_search_data"
ENV = Path(os.environ.get("IHUI_ENV_FILE", str(ROOT / ".env")))


def provider_config(provider: str) -> dict[str, Any]:
    values = dotenv_values(ENV)
    providers = json.loads(values.get("LLM_PROVIDERS", "{}"))
    config = providers.get(provider) or {}
    if not config.get("api_key"):
        raise SystemExit(f"provider 没有 api_key: {provider} ({ENV})")
    return config


def embed(config: dict[str, Any], model: str, texts: list[str], input_type: str, batch_size: int = 32) -> list[list[float]]:
    url = config["api_base"].rstrip("/") + "/embeddings"
    vectors: list[list[float]] = []
    for start in range(0, len(texts), batch_size):
        batch = texts[start : start + batch_size]
        for attempt in range(4):
            response = requests.post(
                url,
                headers={"Authorization": f"Bearer {config['api_key']}", "Content-Type": "application/json"},
                json={"model": model, "input": batch, "input_type": input_type},
                timeout=60,
                # 2026-12-11:与运行时 `_embed_query` 同口径直连，不继承系统代理；
                # 本机一个已停掉的 127.0.0.1:7897 代理会让重建无声失败。
                proxies={"http": None, "https": None},
            )
            if response.status_code == 429 or response.status_code >= 500:
                time.sleep(2**attempt + 1)
                continue
            if response.status_code >= 400:
                raise SystemExit(f"embeddings HTTP {response.status_code}: {response.text[:400]}")
            vectors.extend(item["embedding"] for item in response.json()["data"])
            break
        else:
            raise SystemExit("embeddings 连续限流")
    return vectors


def tool_text(name: str, tool: Any, aliases: dict[str, list[str]]) -> str:
    parts = [name, getattr(tool, "description", "") or ""]
    if aliases.get(name):
        parts.append(" ".join(aliases[name]))
    return "\n".join(parts)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--provider", default="nvidia")
    parser.add_argument("--model", default="nvidia/nemotron-3.5-embed-1b")
    parser.add_argument("--alpha", type=float, default=0.4)
    args = parser.parse_args()

    aliases = json.loads((DATA / "tool-aliases.json").read_text(encoding="utf-8"))
    tools = {getattr(tool, "name", ""): tool for tool in mcp_server.list_tools()}
    names = sorted(tools)
    texts = [tool_text(name, tools[name], aliases) for name in names]
    config = provider_config(args.provider)
    vectors = embed(config, args.model, texts, input_type="passage")
    if any(len(vector) != len(vectors[0]) for vector in vectors):
        raise SystemExit("embedding 维度不一致")

    dim = len(vectors[0])
    matrix = np.asarray(vectors, dtype=np.float16)
    payload = {
        "model": args.model,
        "alpha": args.alpha,
        "dim": dim,
        "dtype": "float16_hex",
        "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "vectors": {
            name: matrix[index].tobytes().hex()
            for index, name in enumerate(names)
        },
    }
    output = DATA / f"tool-embeddings-{args.model.replace('/', '-')}.json"
    output.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"tools={len(names)} dim={dim} file={output} size={output.stat().st_size}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
