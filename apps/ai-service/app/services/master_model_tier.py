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
    4. 其余（auto / 没设 / 值不认识）⇒ 部署档 `MASTER_CHAT_MODEL`；部署档仍是
       已实测不可靠的旧弱模型（gemini-flash-lite-latest）或为空时，统一落到
       `DEFAULT_MASTER_CHAT_MODEL`（Doubao-Seed-2.1-Turbo）。

退役守卫：任何一条腿命中 `is_retired_model` 都直接跳过、回落 auto ——
档位不许把已永久退役的厂商重新引回主链（退役名单权威在 core.default_model）。
"""

from __future__ import annotations

import os
import time
from contextvars import ContextVar, Token
from dataclasses import dataclass
from typing import Final, Mapping

from ..core.default_model import default_chat_model, default_chat_model_for, is_retired_model

MODEL_TIER_AUTO: Final = "auto"
MODEL_TIER_FAST: Final = "fast"
MODEL_TIER_STRONG: Final = "strong"
MODEL_TIER_VALUES: Final = (MODEL_TIER_AUTO, MODEL_TIER_FAST, MODEL_TIER_STRONG)

# 总管默认档（2026-12-23 李总定规）：「默认必须是豆包免费池的 DeepSeek V4.1 Flash」。
# 2026-12-30 实测：`doubao/person-deepseek-v4-1-flash-261017` 本身是个人池别名，
# 但 relay-account-forwarder 的跨平台偏好会把同一模型依次路由到豆包→WorkBuddy→
# Trae→Loomy→Raccoon；此前总管调用在 v1-public 被内部别名守卫二次误杀成 403，
# 修复账号池服务调用豁免后，实测 1.9s 原生返回 tool_calls（实际落到同款 Loomy
# DeepSeek V4.1 Flash），因此默认值保持李总原定不变。全部候选不产生付费。
DEFAULT_MASTER_CHAT_MODEL: Final = "doubao/person-deepseek-v4-1-flash-261017"
# 主模型调用异常/空回包/号池冷却时的降级顺序：先显式直连 Loomy 同款 DeepSeek V4.1
# Flash 与同池 Spark X2.6（均实测原生支持总管工具面），再 WorkBuddy 免费档与小浣熊。
# 2026-12-30 清理：除默认主模型外，其余 `doubao/person-*` 个人池未共享别名服务调用
# 必然 0 候选，不再放进自动降级链白耗重试；OpenRouter `:free` 共享每日额度耗尽
# 整族 429，仍不进入自动链。
MASTER_FALLBACK_MODELS: Final[tuple[str, ...]] = (
    "loomy/deepseek-v4.1-flash-1214",
    "loomy/spark-x2.6",
    "workbuddy/hy4flash-free",
    "raccoon/sn-sensenova-6-9-flash",
    "deepseek-v4-pro",
    "Doubao-Seed-2.1-Pro",
    "qwen3.8-max",
    "kimi-k3.1-pro",
    "minimax-m4",
    "hy4flash",
    "glm-5.4",
    # 2027-01-02：免费号池大面积冷却时，前 11 个候选同轮全部失败（豆包/WorkBuddy/
    # Loomy/DeepSeek 超时或冷却，kimi/glm 401，raccoon/hy4flash 未配置渠道）⇒ 总管
    # 自动处置告警没有可用模型可跑。Pollinations Classic 免费档限制 messages+tools
    # 合计 16,000 字符（总管人格 20k+，必 413），不能做总管兜底。
    # 改为 OpenRouter 零定价模型（pricing prompt/completion=0，实测可发出工具调用），
    # 放在链尾只做最后兜底，不抢主链日常流量；共享每日免费额度耗尽时返回 429 自然失败。
    "openrouter/nvidia/nemotron-3.5-lightning:free",
)
# 2026-12-30：step-5 属平台付费模型，零付费口径下必定被 PaidChannelNotAuthorizedError
# 拦截；留在降级链尾部只会把最后一条错误覆盖成「付费未授权」，掩盖前面真正的冷却原因。
# 实测在总管真实交付任务上随机漏调工具/输出畸形标记的旧默认弱模型。
# 即使生产 .env 还没改，auto 档也不再落到它（显式 model 仍尊重用户输入）。
LEGACY_WEAK_MASTER_MODELS: Final[frozenset[str]] = frozenset(
    {"gemini/gemini-flash-lite-latest"}
)


def deployment_master_model() -> str:
    """部署档 ``MASTER_CHAT_MODEL`` 的唯一读取口。

    pydantic Settings 从 ``.env`` 读入后不会写回 ``os.environ``，此前各处只读
    ``os.getenv`` ⇒ 运维在 ``.env`` 改的部署档永远不生效（2026-12-21 实测总管
    一直落到旧默认 deepseek-v4-pro）。这里优先进程环境（测试/临时覆盖仍即时
    生效），否则读 Settings 已加载的 ``.env`` 值。
    """
    env_val = (os.getenv("MASTER_CHAT_MODEL") or "").strip()
    if env_val:
        return env_val
    try:
        from ..core.config import settings

        return str(getattr(settings, "master_chat_model", "") or "").strip()
    except Exception:  # noqa: BLE001 - 配置读不到不拖垮模型解析
        return ""


def _canonical_model_id(model: str) -> str:
    """去空白并剥掉强制账号池前缀，用于降级链去重（不对模型做改写）。"""
    text = (model or "").strip()
    if text.startswith("account-pool:"):
        text = text[len("account-pool:"):].strip()
    return text


def master_fallback_models(
    primary: str | None = None,
    *,
    explicit: str | None = None,
) -> list[str]:
    """总管当前主模型失败后的候选降级链（不含主模型、不含退役模型）。

    explicit 非空表示用户本次明确点选了模型：尊重用户选择，不追加降级候选，
    保持原有「失败后走通用 auto」行为。
    """
    if explicit and explicit.strip():
        return []
    primary_key = _canonical_model_id(primary or "")
    # 默认档是李总指定的免费 DeepSeek V4.1 Flash：主模型不是它时，
    # 降级链先试它，再排其它候选（主模型就是它时自动去重）。
    ordered = (DEFAULT_MASTER_CHAT_MODEL, *MASTER_FALLBACK_MODELS)
    out: list[str] = []
    seen: set[str] = {primary_key} if primary_key else set()
    for candidate in ordered:
        key = _canonical_model_id(candidate)
        if not key or key in seen or is_retired_model(candidate):
            continue
        seen.add(key)
        out.append(candidate)
    return out


# ── 免费模型健康熔断（2026-12-21 实测）─────────────────────────────────────
# 账号池免费模型的上游额度/通道可用性会分钟级波动：同一时刻 deepseek-v4-pro
# 可能 25s 超时，而 kimi / glm / step / minimax / hy4flash 都 2–4s 原生返回
# tool_calls。一次请求里失败后靠对话降级链切走还不够：下一个请求若仍先撞
# 同一个坏模型，每次都要白等 25s 超时。这里按模型记一个短期冷却，冷却中的
# 模型排到候选队尾，到期自动重新探测（不永久拉黑）。
_MODEL_COOLDOWN_UNTIL: dict[str, float] = {}
MASTER_MODEL_COOLDOWN_SECONDS: Final = 90.0


def mark_master_model_unhealthy(
    model: str | None, *, cooldown_s: float = MASTER_MODEL_COOLDOWN_SECONDS
) -> None:
    key = _canonical_model_id(model or "")
    if key:
        _MODEL_COOLDOWN_UNTIL[key] = time.monotonic() + max(1.0, cooldown_s)


def mark_master_model_healthy(model: str | None) -> None:
    key = _canonical_model_id(model or "")
    if key:
        _MODEL_COOLDOWN_UNTIL.pop(key, None)


def is_master_model_cooling(model: str | None) -> bool:
    key = _canonical_model_id(model or "")
    if not key:
        return False
    until = _MODEL_COOLDOWN_UNTIL.get(key)
    if until is None:
        return False
    if time.monotonic() >= until:
        _MODEL_COOLDOWN_UNTIL.pop(key, None)
        return False
    return True


def master_model_plan(
    primary: str | None,
    fallbacks: list[str] | None = None,
) -> tuple[str, list[str]]:
    """返回（本次实际先试的主模型, 后续降级梯度）。

    默认按 master_fallback_models 补全候选；冷却中的模型移到队尾，仍保留为
    最后兜底（冷却到期后自然重新排回前面）。只有用户显式点选模型时才不改变
    用户的选择 —— 该分支由调用方直接不调用本函数来保证。
    """
    primary_clean = (primary or "").strip()
    tail = list(fallbacks) if fallbacks is not None else master_fallback_models(primary_clean)
    chain: list[str] = []
    seen: set[str] = set()
    for item in [primary_clean, *tail]:
        key = _canonical_model_id(item)
        if not key or key in seen or is_retired_model(item):
            continue
        seen.add(key)
        chain.append(item)
    if not chain:
        return primary_clean or DEFAULT_MASTER_CHAT_MODEL, []
    healthy = [m for m in chain if not is_master_model_cooling(m)]
    cooling = [m for m in chain if is_master_model_cooling(m)]
    ordered = healthy + cooling
    return ordered[0], ordered[1:]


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


def _chosen_tier_model(
    tier: str | None, tier_models: Mapping[str, str | None] | None
) -> str | None:
    """用户为当前档位单独指定的模型；空/退役模型都视为未指定，继续走原默认链。"""
    if not tier_models:
        return None
    code = normalize_tier(tier)
    raw = tier_models.get(code)
    candidate = (raw or "").strip()
    if candidate and not is_retired_model(candidate):
        return candidate
    return None


def resolve_master_model(
    tier: str | None,
    *,
    explicit: str | None = None,
    env_model: str | None = None,
    tier_models: Mapping[str, str | None] | None = None,
) -> str:
    """解出本次总管对话该用的模型 id（带 provider 前缀）。

    Args:
        tier: 用户档位（auto / fast / strong），未知值按 auto。
        explicit: 本次请求体里的 model，非空即用。
        env_model: 部署档 `MASTER_CHAT_MODEL`，只在 auto 档生效。
        tier_models: 用户为各档位单独指定的模型（auto/fast/strong → 模型 id）。
    """
    if explicit and explicit.strip():
        return explicit.strip()

    chosen = _chosen_tier_model(tier, tier_models)
    if chosen:
        return chosen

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
        env_clean = env_model.strip()
        if _canonical_model_id(env_clean).lower() in LEGACY_WEAK_MASTER_MODELS:
            return DEFAULT_MASTER_CHAT_MODEL
        return env_clean
    return DEFAULT_MASTER_CHAT_MODEL


# ── 档位继承（2026-12-14 第二刀）─────────────────────────────────────────────
# 总管把活派给子智能体时，子智能体原本各自按「会话+智能体」稳定落池，
# 用户选了什么档位在这一层完全失传。快档用户派出去的三件活仍压在最强那条
# 慢腿上 —— 设置卡写着「快档」，实际整条链一点都不快。
#
# 用 contextvar 而不是加参数：派活链路经过 orchestrator 的十种 dispatch
# 模式，逐个改签名会把「档位」抄十遍（第二份必然漂移）；contextvar 天然
# 跟着这一次对话的 async 上下文走，并发对话互不串味。

_current_tier: ContextVar[str | None] = ContextVar("master_model_tier", default=None)
_current_tier_models: ContextVar[Mapping[str, str | None]] = ContextVar(
    "master_model_tier_models", default={}
)


@dataclass(frozen=True)
class TierContextToken:
    """set_current_tier 的一次性复位凭证（档位与各档位自定义模型一起复位）。"""

    tier: Token[str | None]
    models: Token[Mapping[str, str | None]]


def set_current_tier(
    tier: str | None, tier_models: Mapping[str, str | None] | None = None
) -> TierContextToken:
    """进入一次总管对话时打上档位与各档位模型；返回 token，出口必须 reset。"""
    return TierContextToken(
        tier=_current_tier.set(normalize_tier(tier)),
        models=_current_tier_models.set(dict(tier_models or {})),
    )


def reset_current_tier(token: TierContextToken) -> None:
    """恢复进入前的档位；子智能体运行结束后调用，防止串到下一条请求。"""
    _current_tier_models.reset(token.models)
    _current_tier.reset(token.tier)


def current_tier() -> str:
    """当前 async 上下文里的档位；没有则按 auto（= 与改造前同行为）。"""
    return normalize_tier(_current_tier.get())


def current_tier_models() -> Mapping[str, str | None]:
    """当前 async 上下文里各档位自定义模型（供子智能体继承）。"""
    return _current_tier_models.get()


def agent_model_for_tier(tier: str | None, key: str | None) -> str:
    """子智能体按总管档位选模型。

    口径：用户给当前档位单独指定了模型（且未退役）就用它；否则 fast / strong 用
    对应默认腿；auto（或任何不认识的值）回原会话稳定池，与这一层出现前逐字节一致。
    """
    chosen = _chosen_tier_model(tier, _current_tier_models.get())
    if chosen:
        return chosen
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
