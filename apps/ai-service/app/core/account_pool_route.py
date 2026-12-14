# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""Admin 账号池反代优先于官方厂商 key。

裸模型名（glm-5.4）和厂商前缀（deepseek/…、openai/…）在 llm_gateway 里会按前缀表
打到官方 key。那些 key 不是 admin 账号池。本模块把这类模型改写到本机 API 的
``/v1``，由网关按账号池选号。

已经带 workbuddy/、ihui/、ihui_relay/ 等账号池前缀的模型不再改写。
``ai_relay_key_pool`` 是平台 key 轮换，不在这里。

回环：发往网关的请求带 ``X-Ihui-Account-Pool-Only: 1``。网关账号池失败时
就地返回，不再回打 ai-service（否则 api → ai-service → api）。

放行不靠 ``IHUI_API_KEY``。每次调用现签一枚内部短期票（用途
``account-pool-chat``，主体 ``service:ai-service``），网关验票后只选运营号池。
签不出票就抛错，调用方不得改打官方 key 或平台 key 池。
"""

from __future__ import annotations

import os
from typing import Any

# 已经是账号池句柄，再改写会变成二次路由。
_ALREADY_POOL_PREFIXES: tuple[str, ...] = (
    "workbuddy/",
    "ihui/",
    "ihui_relay/",
    "raccoon/",
    "byok/",
    "siliconflow-byok/",
)

# 这些前缀在 llm_gateway 里会落到官方厂商 key 或平台 key 池。
# 与 _PREFIX_TO_PROVIDER_CODE 里「官方直连」那一组对齐；不含 stepfun（已退役）
# 与 agnes（自有免费端点）。
_OFFICIAL_VENDOR_PREFIXES: tuple[str, ...] = (
    "glm-",
    "claude-",
    "anthropic/",
    "gpt-",
    "openai/",
    "o1-",
    "o3-",
    "o4-",
    "deepseek",
    "qwen",
    "doubao-",
    "grok-",
    "xai/",
    "gemini",
    "groq/",
    "openrouter/",
    "zhipu/",
    "siliconflow/",
    "mimo",
    "hunyuan-",
    "kimi",
    "moonshot",
)

# 与 apps/api/src/services/account-pool-gateway.ts 的头名逐字相同（HTTP 不区分大小写）。
ACCOUNT_POOL_ONLY_HEADER = "X-Ihui-Account-Pool-Only"
ACCOUNT_POOL_TIMEOUT_S = 90
# 内部票用途。与两侧 INTERNAL_TICKET_SCOPES 里的 account-pool-chat 同笔。
ACCOUNT_POOL_CHAT_SCOPE = "account-pool-chat"
# LiteLLM 的 OpenAI 兼容客户端拒绝空 api_key。这不是凭据，网关看到只走账号池的头时不认它。
ACCOUNT_POOL_SERVICE_BEARER = "account-pool-service"


def gateway_model_of(model: str | None) -> str | None:
    """官方厂商形态的模型 id；已经是账号池句柄或空模型则返回 None。"""
    raw = (model or "").strip()
    if not raw or raw.lower() == "auto":
        return None
    lowered = raw.lower()
    if lowered.startswith(_ALREADY_POOL_PREFIXES):
        return None
    if any(lowered.startswith(prefix) for prefix in _OFFICIAL_VENDOR_PREFIXES):
        return raw
    return None


def account_pool_gateway_base() -> str:
    """本机 admin 账号池反代的 OpenAI 兼容根（…/v1）。"""
    explicit = (os.environ.get("ACCOUNT_POOL_GATEWAY_BASE") or "").strip().rstrip("/")
    if explicit:
        return explicit
    from .config import settings

    root = (settings.api_service_url or "http://127.0.0.1:8802").strip().rstrip("/")
    return f"{root}/v1"


def is_account_pool_base(api_base: str | None) -> bool:
    if not api_base:
        return False
    return api_base.strip().rstrip("/") == account_pool_gateway_base()


def account_pool_resolution(model: str | None) -> tuple[str, str, str] | None:
    """官方厂商形态返回 (占位 bearer, api_base, litellm_model)。不是这类模型则 None。"""
    target = gateway_model_of(model)
    if target is None:
        return None
    base = account_pool_gateway_base()
    return ACCOUNT_POOL_SERVICE_BEARER, base, f"openai/{target}"


def apply_account_pool_call(call_kwargs: dict[str, Any], api_base: str | None) -> None:
    """账号池反代这次调用：现签内部票，禁止回环，并给慢账号留超时。

    票是一次性的，所以每次调用都重新签，并把 litellm 重试关掉。
    签不出票时抛错，不把这次调用放去官方 key。
    """
    if not is_account_pool_base(api_base):
        return
    from app.core.internal_ticket import (
        INTERNAL_SERVICE_PRINCIPAL_AI,
        require_internal_service_headers,
    )

    headers = dict(call_kwargs.get("extra_headers") or {})
    headers[ACCOUNT_POOL_ONLY_HEADER] = "1"
    headers.update(
        require_internal_service_headers(
            INTERNAL_SERVICE_PRINCIPAL_AI,
            ACCOUNT_POOL_CHAT_SCOPE,
        )
    )
    call_kwargs["extra_headers"] = headers
    # 同一张票不能给 litellm 的自动重试再用（网关验票即核销）。
    call_kwargs["num_retries"] = 0
    timeout = call_kwargs.get("timeout") or 0
    if isinstance(timeout, (int, float)) and not isinstance(timeout, bool):
        if timeout < ACCOUNT_POOL_TIMEOUT_S:
            call_kwargs["timeout"] = ACCOUNT_POOL_TIMEOUT_S
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
