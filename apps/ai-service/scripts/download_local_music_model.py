# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""下载本地免费音乐生成模型（MusicGen-small，约 2.36GB）。

用法（在 apps/ai-service 目录执行）：
    python scripts/download_local_music_model.py
    python scripts/download_local_music_model.py --target tmp/models/musicgen-small

走 ModelScope 国内镜像并分段并发下载，不依赖 HuggingFace 网络。
"""

from __future__ import annotations

import argparse
import concurrent.futures
import os
import time
from pathlib import Path

import httpx

REPO = "facebook/musicgen-small"
BASE_URL = f"https://modelscope.cn/models/{REPO}/resolve/master"
TOTAL_BYTES = 2364427288
SMALL_FILES = [
    "config.json",
    "generation_config.json",
    "preprocessor_config.json",
    "special_tokens_map.json",
    "spiece.model",
    "tokenizer.json",
    "tokenizer_config.json",
]


def _download_file(url: str, target: Path) -> None:
    with httpx.stream("GET", url, timeout=300, follow_redirects=True) as response:
        response.raise_for_status()
        with target.open("wb") as handle:
            for block in response.iter_bytes(1024 * 256):
                handle.write(block)


def _download_chunk(url: str, target: Path, index: int, start: int, end: int) -> Path:
    part = target.with_name(f"{target.name}.{index}.part")
    headers = {"Range": f"bytes={start}-{end}", "Accept-Encoding": "identity"}
    with httpx.stream("GET", url, headers=headers, timeout=300, follow_redirects=True) as response:
        response.raise_for_status()
        with part.open("wb") as handle:
            for block in response.iter_bytes(1024 * 256):
                handle.write(block)
    actual = part.stat().st_size
    expected = end - start + 1
    if actual != expected:
        raise RuntimeError(f"分段 {index} 大小异常：{actual} != {expected}")
    return part


def _download_large(url: str, target: Path, workers: int = 8) -> None:
    chunk = TOTAL_BYTES // workers
    ranges = []
    for index in range(workers):
        begin = index * chunk
        finish = TOTAL_BYTES - 1 if index == workers - 1 else (index + 1) * chunk - 1
        ranges.append((index, begin, finish))
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        parts = list(
            pool.map(lambda item: _download_chunk(url, target, *item), ranges)
        )
    merging = target.with_name(f"{target.name}.merging")
    with merging.open("wb") as output:
        for part in parts:
            with part.open("rb") as source:
                while True:
                    block = source.read(1024 * 1024)
                    if not block:
                        break
                    output.write(block)
    os.replace(merging, target)
    for part in parts:
        part.unlink(missing_ok=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--target",
        default=str(Path(__file__).resolve().parents[1] / "tmp" / "models" / "musicgen-small"),
    )
    args = parser.parse_args()
    target = Path(args.target)
    target.mkdir(parents=True, exist_ok=True)
    started = time.time()

    for name in SMALL_FILES:
        destination = target / name
        if destination.is_file() and destination.stat().st_size > 0:
            continue
        print(f"下载 {name}")
        _download_file(f"{BASE_URL}/{name}", destination)

    weights = target / "model.safetensors"
    if weights.is_file() and weights.stat().st_size == TOTAL_BYTES:
        print("模型主文件已存在，跳过")
    else:
        print("并发下载 model.safetensors（约 2.36GB）")
        _download_large(f"{BASE_URL}/model.safetensors", weights)

    print(f"完成：{target}，耗时 {round(time.time() - started, 1)} 秒")


if __name__ == "__main__":
    main()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
