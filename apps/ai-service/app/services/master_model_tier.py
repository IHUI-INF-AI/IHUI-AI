# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管模型档位：用户一次选择 → 具体模型 id 的唯一映射（2026-12-14 立）。

为什么要这一层：
    2026-12-14 实测，总管连续几轮 12 次迭代全压在
    `nvidia/nemotron-3-ultra-550b-a55b` 上 —— 同一句「数一下依赖」换个模型问
    就办得成，压在这个模型上就办不成。用户想「换快档」「换强档」时，当前只能
    改 `.env` 再重启进程，这是运维的活，不是用户的活。

    档位把「用哪条腿」变成一次用户偏好，与 style / proactivity 落在同一张表
    (`user_preferences(group='master_profile')`)，零新表、零新迁移。

映射口径（靠前者胜）：
    1. 本次请求显式传的 model —— 用户这一次就要它；
    2. 用户选中 strong ⇒ `settings.litellm_model`（主链档）；
    3. 用户选中 fast   ⇒ `settings.litellm_fallback_model`（快档）；
    4. 其余（auto / 没设 / 值不认识）⇒ `default_chat_model()` 原有解析链，
       与这一层出现前逐零差异。

退役守卫：任何一条腿命中 `is_retired_model` 都直接跳过、回落 auto ——
档位不许把已永久退役的厂商重新引回主链（退役名单权威在 core.default_model）。
"""

from __future__ import annotations

from typing import Final

from ..core.default_model import default_chat_model, is_retired_model

MODEL_TIER_AUTO: Final = "auto"
MODEL_TIER_FAST: Final = "fast"
MODEL_TIER_STRONG: Final = "strong"
MODEL_TIER_VALUES: Final = (MODEL_TIER_AUTO, MODEL_TIER_FAST, MODEL_TIER_STRONG)


def normalize_tier(value: str | None) -> str:
    """未知值 / 空值一律 auto：档位是增强项，读错不能把主链带跑偏。"""
    text = (value or "").strip().lower()
    return text if text in MODEL_TIER_VALUES else MODEL_TIER_AUTO


def _strong_model() -> str | None:
    """主链档（`LITELLM_MODEL`）。延迟导入 settings：避免 import 期耦合。"""
    try:
        from ..core.config import settings

        return str(getattr(settings, "litellm_model", "") or "").strip() or None
    except Exception:  # noqa: BLE001 - 配置读不到就回落 auto，不拖垮对话
        return None


def _fast_model() -> str | None:
    """快档（`LITELLM_FALLBACK_MODEL`）。"""
    try:
        from ..core.config import settings

        return str(getattr(settings, "litellm_fallback_model", "") or "").strip() or None
    except Exception:  # noqa: BLE001
        return None


def resolve_master_model(
    tier: str | None,
    *,
    explicit: str | None = None,
    env_model: str | None = None,
) -> str:
    """解出本次总管对话该用的模型 id（带 provider 前缀）。

    Args:
        tier: 用户档位（auto / fast / strong），未知值按 auto。
        explicit: 本次请求体里的 model，非空即用。
        env_model: 部署档 `MASTER_CHAT_MODEL`，只在 auto 档生效。
    """
    if explicit and explicit.strip():
        return explicit.strip()

    tier_code = normalize_tier(tier)
    if tier_code == MODEL_TIER_STRONG:
        candidate = _strong_model()
        if candidate and not is_retired_model(candidate):
            return candidate
    elif tier_code == MODEL_TIER_FAST:
        candidate = _fast_model()
        if candidate and not is_retired_model(candidate):
            return candidate

    if env_model and env_model.strip():
        return env_model.strip()
    return default_chat_model()
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
