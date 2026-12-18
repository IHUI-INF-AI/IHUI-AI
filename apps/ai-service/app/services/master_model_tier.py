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

from contextvars import ContextVar, Token
from typing import Final

from ..core.default_model import default_chat_model, default_chat_model_for, is_retired_model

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
    """快档腿：优先总管专用 `MASTER_FAST_MODEL`，为空再回退全局 `LITELLM_FALLBACK_MODEL`。

    2026-12-14 实测：这个值必须是「真的能出结果的腿」。上一版是
    `nvidia/nemotron-3.5-bolt-e4b`，选快档后总管直接 404（NVIDIA 侧回
    `DEGRADED function cannot be invoked`），用户看到的是「LLM 摘要失败」。
    已换成实测可用的小模型；再换值时先直连渠道打一次 chat/completions 验活。

    2026-12-15：全局 fallback 还兜着所有智能体的主链故障，总管快档换腿不该逼得
    全局兜底一起换，因此加 `MASTER_FAST_MODEL` 专用覆盖；留空时与历史行为逐字节一致。
    """
    try:
        from ..core.config import settings

        dedicated = str(getattr(settings, "master_fast_model", "") or "").strip()
        if dedicated:
            return dedicated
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


# ── 档位继承（2026-12-14 第二刀）─────────────────────────────────────────────
# 总管把活派给子智能体时，子智能体原本各自按「会话+智能体」稳定落池，
# 用户选了什么档位在这一层完全失传。快档用户派出去的三件活仍压在最强那条
# 慢腿上 —— 设置卡写着「快档」，实际整条链一点都不快。
#
# 用 contextvar 而不是加参数：派活链路经过 orchestrator 的十种 dispatch
# 模式，逐个改签名会把「档位」抄十遍（第二份必然漂移）；contextvar 天然
# 跟着这一次对话的 async 上下文走，并发对话互不串味。

_current_tier: ContextVar[str | None] = ContextVar("master_model_tier", default=None)


def set_current_tier(tier: str | None) -> Token[str | None]:
    """进入一次总管对话时打上档位；返回 token，出口必须 reset。"""
    return _current_tier.set(normalize_tier(tier))


def reset_current_tier(token: Token[str | None]) -> None:
    """恢复进入前的档位；子智能体运行结束后调用，防止串到下一条请求。"""
    _current_tier.reset(token)


def current_tier() -> str:
    """当前 async 上下文里的档位；没有则按 auto（= 与改造前同行为）。"""
    return normalize_tier(_current_tier.get())


def agent_model_for_tier(tier: str | None, key: str | None) -> str:
    """子智能体按总管档位选模型。

    口径：fast / strong 用对应的腿；auto（或任何不认识的值）回原会话稳定池，
    与这一层出现前逐字节一致 —— 档位只在用户显式选择时改变子智能体的行为。
    """
    tier_code = normalize_tier(tier)
    if tier_code == MODEL_TIER_FAST:
        candidate = _fast_model()
        if candidate and not is_retired_model(candidate):
            return candidate
    elif tier_code == MODEL_TIER_STRONG:
        candidate = _strong_model()
        if candidate and not is_retired_model(candidate):
            return candidate
    return default_chat_model_for(key)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
