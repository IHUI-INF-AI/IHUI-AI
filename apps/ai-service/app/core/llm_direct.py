# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""语音链路直连 LLM(2026-12-01 立)。

为什么绕过 LiteLLM:同一台 8812 网关、同一个模型、同一段提示实测 ——
  · 直连 httpx 流式:首字 1734ms
  · 经 LiteLLM 流式:首字 5251ms(多出的 3.5 秒来自适配层/重试/成本表)
实时语音的首响就是产品生命线,所以这一条走直连;其它场景继续用 llm_gateway
(厂商适配、故障转移、计费、埋点都在那一层,不能为语音让路)。

接口只做 OpenAI 兼容(/v1/chat/completions + SSE):凡能进 LLM_PROVIDERS 的
provider 都命中这一种形态,不需要逐家适配。
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from typing import Any

import httpx

from .config import settings

logger = logging.getLogger(__name__)

# 默认取运维预设的 LITELLM_MODEL(本机 = ihui_relay/DeepSeek-V4.1-Flash),
# 但直连要的是"真实模型名 + provider 的 base/key",所以这里按 "/" 拆。
_DEFAULT_PROVIDER = "ihui_relay"
_DEFAULT_TIMEOUT = httpx.Timeout(connect=10.0, read=120.0, write=10.0, pool=10.0)


def _split_model(model: str | None) -> tuple[str, str]:
    """把 `ihui_relay/DeepSeek-V4.1-Flash` 拆成 (provider, 真实模型名)。

    无前缀时按默认 provider 处理,模型名原样使用 —— 与 llm_gateway 的
    `provider/模型` 约定一致,不另立规矩。
    """
    raw = (model or getattr(settings, "litellm_model", "") or "").strip()
    if "/" in raw:
        provider, real = raw.split("/", 1)
        return provider or _DEFAULT_PROVIDER, real
    return _DEFAULT_PROVIDER, raw


def _credentials(provider: str) -> tuple[str, str, str] | None:
    """取 (api_base, key, secret);配置缺失返回 None(调用方走引擎兜底)。

    凭据形态两种都吃:双因子(`ihui_xxx` + `sk_yyy`)与单凭据组合(`ihui_xxx.sk_yyy`)。
    组合形态在这里拆开,请求头按 api /v1 的要求同时带 Authorization 与 X-Api-Secret。
    """
    cfg = settings.get_provider_config(provider)
    base = (getattr(cfg, "api_base", None) or "").rstrip("/")
    token = (getattr(cfg, "api_key", None) or "").strip()
    if not base or not token:
        return None
    if "." in token and token.startswith("ihui_"):
        key, secret = token.split(".", 1)
        return base, key, secret
    return base, token, ""


def available(model: str | None = None) -> bool:
    """直连是否可用(只看配置,不探网)。"""
    provider, _ = _split_model(model)
    return _credentials(provider) is not None


async def stream_reply(
    messages: list[dict[str, Any]],
    *,
    model: str | None = None,
    max_tokens: int = 512,
    temperature: float = 0.7,
) -> AsyncIterator[str]:
    """逐段产出正文(跳过 reasoning_content,语音只念正文)。

    失败一律抛异常,由调用方决定"回落到引擎"还是"直接报错" —— 这里不做静默降级,
    否则空回复会被当成正常结果。
    """
    provider, real_model = _split_model(model)
    creds = _credentials(provider)
    if creds is None:
        raise RuntimeError(f"provider {provider} 未配置 api_base/api_key")
    base, key, secret = creds

    headers = {"Content-Type": "application/json"}
    if key:
        headers["Authorization"] = f"Bearer {key}"
    if secret:
        headers["X-Api-Secret"] = secret

    payload = {
        "model": real_model,
        "messages": messages,
        "stream": True,
        "max_tokens": max_tokens,
        "temperature": temperature,
    }

    async with httpx.AsyncClient(timeout=_DEFAULT_TIMEOUT) as client:
        async with client.stream(
            "POST", f"{base}/chat/completions", json=payload, headers=headers
        ) as resp:
            if resp.status_code != 200:
                body = (await resp.aread()).decode("utf-8", "ignore")[:200]
                raise RuntimeError(f"上游 {resp.status_code}: {body}")
            async for line in resp.aiter_lines():
                if not line or not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    break
                try:
                    obj = json.loads(data)
                except ValueError:
                    continue
                delta = ((obj.get("choices") or [{}])[0].get("delta") or {})
                piece = delta.get("content") or ""
                if piece:
                    yield piece
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
