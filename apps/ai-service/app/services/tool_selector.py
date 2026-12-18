# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""可选工具选择器：把混合检索的 Top-5 交给强模型只做候选内选择。

默认关闭；开启后只在候选分数接近（或调用方显式 select=true）时触发，
避免给每一次 tool_search 都加一次外部模型调用。任何网络/解析失败都返回
带 error 的降级结果，调用方继续用原检索顺序，绝不阻断工具调用。
"""

from __future__ import annotations

import json
import logging
import os
import re
import time
from typing import Any

from app.core.config import settings
from app.services.tool_search import ToolSearchHit

logger = logging.getLogger(__name__)

DEFAULT_PROVIDER = "nvidia"
DEFAULT_MODEL = "nvidia/nemotron-3-ultra-550b-a55b"


def is_tool_selector_enabled() -> bool:
    """是否启用强模型选择器（默认 off）。"""
    return os.environ.get("TOOL_SELECTOR_ENABLED", "off").strip().lower() in (
        "on",
        "1",
        "true",
        "yes",
    )


def selector_margin() -> float:
    """Top-1 与 Top-2 分数差低于该值时视为候选互斥，触发选择器。

    分数是 BM25/embedding 归一化后的加权和（0–1），不是原始 BM25 分。
    62 条隐藏集实测：加工具示例前，阈值 0.05 覆盖 12/62（19.4%）低置信候选，
    其中 6 条 Top-5 含正确工具；加工具示例后覆盖 11/62（17.7%），11 条都含正确
    工具。示例后 11 条端到端里，selector 选中 11/11、Agnes 基线 11/11、写入
    selected 后仍 11/11，没有可测增量；因此只保留为可选实验能力，默认 off。
    保留 0.05 而不收窄到 0.02，是为了覆盖生产流量分布变化。
    """
    try:
        return max(0.0, float(os.environ.get("TOOL_SELECTOR_MARGIN", "0.05")))
    except (TypeError, ValueError):
        return 0.05


def needs_selection(hits: list[ToolSearchHit]) -> bool:
    """候选是否足够接近；单候选不触发。"""
    if len(hits) < 2:
        return False
    return (hits[0].score - hits[1].score) <= selector_margin()


def _candidate_block(hits: list[ToolSearchHit]) -> str:
    lines = []
    for index, hit in enumerate(hits, 1):
        description = (hit.description or "").strip().replace("\n", " ")
        lines.append(f"{index}. {hit.name}: {description[:220]}")
    return "\n".join(lines)


def _parse_tool(content: str, allowed: list[str]) -> str | None:
    """只接受候选内的工具名；兼容 JSON、代码围栏和残缺 JSON。"""
    text = (content or "").strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.S)
    try:
        obj = json.loads(text)
        name = obj.get("tool") if isinstance(obj, dict) else None
        return name if isinstance(name, str) and name in allowed else None
    except json.JSONDecodeError:
        match = re.search(r'"tool"\s*:\s*"([^"]+)"', text)
        return match.group(1) if match and match.group(1) in allowed else None


def select_tool(query: str, hits: list[ToolSearchHit]) -> dict[str, Any]:
    """同步选择；返回 {name, provider, model, latency_ms} 或 {error,...}。"""
    provider = os.environ.get("TOOL_SELECTOR_PROVIDER", DEFAULT_PROVIDER).strip()
    model = os.environ.get("TOOL_SELECTOR_MODEL", DEFAULT_MODEL).strip()
    if not query.strip() or not hits:
        return {"error": "query 或候选为空", "provider": provider, "model": model}
    try:
        config = settings.get_provider_config(provider)
        if not config.api_key or not config.api_base:
            return {
                "error": f"provider {provider} 未配置 api_key/api_base",
                "provider": provider,
                "model": model,
            }
        prompt = (
            f"用户请求：{query.strip()}\n\n"
            f"候选工具：\n{_candidate_block(hits)}\n\n"
            '只选一个最能完成用户请求的工具，输出 {"tool":"工具名"}。'
        )
        started = time.perf_counter()
        import requests

        timeout = float(os.environ.get("TOOL_SELECTOR_TIMEOUT", "30"))
        for attempt in range(3):
            response = requests.post(
                str(config.api_base).rstrip("/") + "/chat/completions",
                headers={
                    "Authorization": f"Bearer {config.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": "你是工具选择器。只输出 JSON，不要解释。"},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0,
                    "max_tokens": 2048,
                },
                timeout=timeout,
            )
            if response.status_code == 429 or response.status_code >= 500:
                # 免费池/共享模型常见 429；最多退避两次，仍失败则降级回检索顺序。
                if attempt < 2:
                    time.sleep(2 ** attempt + 1)
                continue
            break
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        if response.status_code != 200:
            return {
                "error": f"HTTP {response.status_code}: {response.text[:160]}",
                "provider": provider,
                "model": model,
                "latency_ms": latency_ms,
            }
        data = response.json()
        message = (data.get("choices") or [{}])[0].get("message") or {}
        content = message.get("content") or message.get("reasoning_content") or ""
        name = _parse_tool(content, [hit.name for hit in hits])
        if not name:
            return {
                "error": f"无法从返回中解析候选工具: {content[:160]}",
                "provider": provider,
                "model": model,
                "latency_ms": latency_ms,
            }
        return {
            "name": name,
            "provider": provider,
            "model": model,
            "latency_ms": latency_ms,
        }
    except Exception as error:  # noqa: BLE001 - 选择失败必须降级，不阻断检索
        logger.warning("tool selector 调用失败(降级): %s", error)
        return {"error": str(error)[:200], "provider": provider, "model": model}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
