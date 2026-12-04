# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""LLM 上游错误人话化 + 末位兜底链的回归锚(2026-12-04 立)。

钉两件本次修复的判据:
1. 人机验证/额度/限流/超时/凭据都必须给行动句,且不得把上游原文漏进用户文案;
2. 末位兜底链只有 core.default_model 一份,pollinations 不得回到默认链。
"""

from __future__ import annotations

import time

from app.core.default_model import last_resort_chain
from app.services.conversation import humanize_llm_error
from app.services.model_availability import (
    ModelAvailabilityService,
    ProviderErrorType,
    ProviderHealth,
    ProviderHealthStatus,
)


def test_human_verify_error_is_actionable() -> None:
    text = humanize_llm_error('DoubaoUpstreamError: 请先完成人机验证')
    assert "人机验证" in text
    assert "请先完成人机验证" not in text
    assert "已自动暂停该通道" in text


def test_human_verify_english_captcha() -> None:
    text = humanize_llm_error("403 captcha verification required")
    assert "人机验证" in text
    assert "captcha" not in text.lower()


def test_daily_free_quota() -> None:
    text = humanize_llm_error(
        "litellm.APIError: 402 Free limit reached: 100 replies a day per IP"
    )
    assert "免费额度" in text
    assert "Free limit reached" not in text


def test_rate_limit() -> None:
    text = humanize_llm_error("litellm.RateLimitError: 429 too many requests")
    assert "限流" in text
    assert "429" not in text


def test_timeout() -> None:
    text = humanize_llm_error("litellm.Timeout: request timed out after 30s")
    assert "超时" in text


def test_auth() -> None:
    text = humanize_llm_error("401 Unauthorized invalid api key")
    assert "凭据" in text
    assert "401" not in text


def test_unknown_is_generic_without_raw() -> None:
    raw = "SomeVendorException: E_COMPLEX_INTERNAL_STATE"
    text = humanize_llm_error(raw)
    assert "暂时不可用" in text
    assert raw not in text


def test_last_resort_chain_single_source_and_no_pollinations() -> None:
    chain = last_resort_chain()
    assert chain[0] == "agnes/agnes-3.0-flash"
    assert "pollinations/openai-fast" not in chain
    # 调用方拿副本:改返回值不得污染真相源
    chain.append("pollinations/openai-fast")
    assert "pollinations/openai-fast" not in last_resort_chain()


def test_daily_quota_blocks_longer_than_normal_quota() -> None:
    svc = ModelAvailabilityService()
    now = time.time()
    svc._health["pollinations"] = ProviderHealth(
        status=ProviderHealthStatus.DOWN,
        last_check=now - 3600,
        error="free limit reached: 100 replies a day per IP",
        error_type=ProviderErrorType.PAYMENT_REQUIRED,
    )
    # 1 小时前命中日额度 ⇒ 仍在 6h 冷却窗内
    assert svc.is_provider_quota_blocked("pollinations") is True
    # 普通额度错误仍按 5 分钟窗:1 小时前早已过期
    svc._health["normal"] = ProviderHealth(
        status=ProviderHealthStatus.DOWN,
        last_check=now - 3600,
        error="quota exceeded",
        error_type=ProviderErrorType.PAYMENT_REQUIRED,
    )
    assert svc.is_provider_quota_blocked("normal") is False
    # 7 小时前命中日额度 ⇒ 6h 窗也过期,恢复可试
    svc._health["pollinations"].last_check = now - 7 * 3600
    assert svc.is_provider_quota_blocked("pollinations") is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
