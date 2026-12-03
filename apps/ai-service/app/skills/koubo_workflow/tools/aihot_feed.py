# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""AIHOT v2 Markdown 拉取与解析（koubo 工作流本地工具）。

旧 aihot.virxact.com /api/public/items 已于 2026-11-30 停用，返回 410。
新接口只给 Markdown，不给 JSON；本模块把条目解析成
``title / url / source / published_at / category / summary / rank``，
供选题池和热点覆盖门禁直接消费。
"""

from __future__ import annotations

import gzip
import json
import re
import urllib.parse
import urllib.request
from typing import Any

AIHOT_BASE = "https://aihot.news/api/v1/agent"
AIHOT_UA = "aihot-skill/2.0.0 (+https://aihot.news/aihot-skill/)"

_ITEM_RE = re.compile(
    r"^(?:第\s*(\d+)\s*名：)?(?:\d+\.\s*)?\[([^\]]+)\]"
    r"\((https://aihot\.news/items/[^)]+)\)"
)
_CATEGORIES = {
    "模型",
    "产品",
    "论文",
    "教程",
    "行业",
    "观点",
    "工具",
    "应用",
}


def _clean_meta(meta: str) -> dict[str, Any]:
    meta = meta.strip()
    for prefix in ("信源：", "来源："):
        if meta.startswith(prefix):
            meta = meta[len(prefix):].strip()
            break
    parts = [p.strip() for p in meta.split("·") if p.strip()]
    out: dict[str, Any] = {"source": parts[0] if parts else ""}
    for part in parts[1:]:
        if "发布于" in part:
            out["published_at"] = part.split("发布于", 1)[1].strip()
        elif "最新进展" in part:
            out["published_at"] = part.split("最新进展", 1)[1].strip()
        elif part in _CATEGORIES:
            out["category"] = part
    return out


def parse_aihot_items(markdown: str) -> list[dict[str, Any]]:
    """解析 AIHOT v2 Markdown；无法识别的行直接跳过，不猜。"""
    items: list[dict[str, Any]] = []
    current: dict[str, Any] | None = None

    def flush() -> None:
        nonlocal current
        if current and current.get("title") and current.get("url"):
            items.append(current)
        current = None

    for line in markdown.splitlines():
        match = _ITEM_RE.match(line.strip())
        if match:
            flush()
            rank = int(match.group(1)) if match.group(1) else len(items) + 1
            url = match.group(3)
            current = {
                "rank": rank,
                "title": match.group(2).strip(),
                "url": url,
                "id": url.rstrip("/").split("/")[-1],
                "source": "",
                "published_at": "",
                "category": "",
                "summary": "",
                "original_url": "",
            }
            continue
        if current is None:
            continue
        stripped = line.strip()
        if stripped.startswith("摘要："):
            current["summary"] = stripped[3:].strip()
        elif stripped.startswith("原文："):
            current["original_url"] = stripped[3:].strip()
        elif stripped.startswith(("信源：", "来源：")) or (
            "·" in stripped and ("发布于" in stripped or "最新进展" in stripped)
        ):
            current.update(_clean_meta(stripped))
    flush()
    return items


def _get(url: str, timeout: int = 20) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": AIHOT_UA,
            "Accept": "text/markdown, text/plain",
            # 2026-11-30 实测：AIHOT v2 对 identity 返回 406，必须收 gzip。
            "Accept-Encoding": "gzip",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        if getattr(resp, "status", 200) >= 400:
            raise RuntimeError(f"AIHOT HTTP {resp.status}")
        body = resp.read()
        if (resp.headers.get("Content-Encoding") or "").lower() == "gzip":
            body = gzip.decompress(body)
        return str(body.decode("utf-8", "replace"))


def fetch_aihot_items(
    *,
    action: str = "latest",
    query: str = "",
    window: str = "7d",
    limit: int = 30,
    timeout: int = 20,
) -> list[dict[str, Any]]:
    """拉 AIHOT v2 并解析；网络/格式异常抛出，由调用方降级。"""
    safe_limit = max(1, min(int(limit or 10), 30))
    if action == "search":
        q = query.strip()
        if not q:
            raise ValueError("AIHOT search 需要非空 query")
        url = f"{AIHOT_BASE}/search?q={urllib.parse.quote(q, safe='')}"
    elif action == "latest":
        window = "7d" if window == "7d" else "24h"
        url = f"{AIHOT_BASE}/latest?limit={safe_limit}"
        if window == "7d":
            url += "&window=7d"
    elif action == "hot":
        url = f"{AIHOT_BASE}/hot"
    else:
        raise ValueError(f"不支持的 AIHOT action: {action}")
    return parse_aihot_items(_get(url, timeout=timeout))


if __name__ == "__main__":  # pragma: no cover - CLI 自检
    import sys

    payload = fetch_aihot_items(
        action=sys.argv[1] if len(sys.argv) > 1 else "latest",
        query=sys.argv[2] if len(sys.argv) > 2 else "",
    )
    print(json.dumps(payload, ensure_ascii=False, indent=2))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
