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

网关凭据只读环境变量 ``IHUI_API_KEY``，不进代码、不进日志。未配置时本模块
返回 None，调用方保持原解析（不拿空 key 去打网关）。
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
    """命中则返回 (api_key, api_base, litellm_model)。未配置网关凭据则 None。"""
    target = gateway_model_of(model)
    if target is None:
        return None
    key = (os.environ.get("IHUI_API_KEY") or "").strip()
    if not key:
        return None
    base = account_pool_gateway_base()
    return key, base, f"openai/{target}"


def apply_account_pool_call(call_kwargs: dict[str, Any], api_base: str | None) -> None:
    """账号池反代这次调用：禁止网关再回打 ai-service，并给慢账号留超时。"""
    if not is_account_pool_base(api_base):
        return
    headers = dict(call_kwargs.get("extra_headers") or {})
    headers[ACCOUNT_POOL_ONLY_HEADER] = "1"
    call_kwargs["extra_headers"] = headers
    timeout = call_kwargs.get("timeout") or 0
    if isinstance(timeout, (int, float)) and not isinstance(timeout, bool):
        if timeout < ACCOUNT_POOL_TIMEOUT_S:
            call_kwargs["timeout"] = ACCOUNT_POOL_TIMEOUT_S
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
