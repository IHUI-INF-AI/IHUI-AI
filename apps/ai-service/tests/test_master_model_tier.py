# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""总管模型档位解析（2026-12-14 立）。

钉住四条口径：
  1. 本次请求显式 model 永远赢；
  2. strong / fast 档读到配置值；
  3. auto 档退回部署默认（MASTER_CHAT_MODEL）；
  4. 退役厂商的模型即使被写进 strong 也不许回到主链（回落 auto）。

回归价值：2026-12-14 之前，主链只被 .env 里那条 NVIDIA 全占，用户想换哪条腿都得
改文件重启；这一层把「选哪条腿」变成了 persona 里的一维，若解析错了，用户改档位
会静默无效 —— 所以每条分支都要有断言。
"""

from __future__ import annotations

import pytest

from app.core.config import settings
from app.services import master_model_tier as tier_mod


def test_normalize_tier_unknown_falls_back_to_auto() -> None:
    assert tier_mod.normalize_tier(None) == "auto"
    assert tier_mod.normalize_tier("") == "auto"
    assert tier_mod.normalize_tier("turbo") == "auto"
    assert tier_mod.normalize_tier(" STRONG ") == "strong"


def test_explicit_model_wins_over_everything(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "litellm_model", "meta/strong", raising=False)
    out = tier_mod.resolve_master_model(
        "strong", explicit="meta/explicit", env_model="meta/env"
    )
    assert out == "meta/explicit"


def test_strong_tier_picks_litellm_model(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "litellm_model", "meta/strong", raising=False)
    out = tier_mod.resolve_master_model("strong", env_model="meta/env")
    assert out == "meta/strong"


def test_fast_tier_picks_fallback_model(monkeypatch: pytest.MonkeyPatch) -> None:
    # 显式清空专用腿：本机 .env 可能配了 MASTER_FAST_MODEL，单测不能被部署环境污染。
    monkeypatch.setattr(settings, "master_fast_model", "", raising=False)
    monkeypatch.setattr(settings, "litellm_fallback_model", "meta/fast", raising=False)
    out = tier_mod.resolve_master_model("fast", env_model="meta/env")
    assert out == "meta/fast"


def test_fast_tier_prefers_dedicated_master_fast_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """MASTER_FAST_MODEL 非空时压过全局 fallback，且不动全局兜底键本身。"""
    monkeypatch.setattr(settings, "master_fast_model", "pool/glm-fast", raising=False)
    monkeypatch.setattr(
        settings, "litellm_fallback_model", "meta/global-fallback", raising=False
    )
    out = tier_mod.resolve_master_model("fast", env_model="meta/env")
    assert out == "pool/glm-fast"
    # 只是读取优先级，不应改写全局兜底配置。
    assert settings.litellm_fallback_model == "meta/global-fallback"


def test_auto_tier_uses_env_model(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "litellm_model", "meta/strong", raising=False)
    out = tier_mod.resolve_master_model("auto", env_model="meta/env")
    assert out == "meta/env"


def test_retired_strong_model_is_skipped(monkeypatch: pytest.MonkeyPatch) -> None:
    # stepfun 是永久退役厂商，见 core.default_model.RETIRED_PROVIDERS。
    monkeypatch.setattr(settings, "litellm_model", "stepfun/old-model", raising=False)
    out = tier_mod.resolve_master_model("strong", env_model="meta/env")
    assert out == "meta/env"


def test_missing_env_falls_back_to_default_chain(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "litellm_model", "", raising=False)
    monkeypatch.delenv("MASTER_CHAT_MODEL", raising=False)
    out = tier_mod.resolve_master_model("auto")
    assert isinstance(out, str) and out.strip()


def test_agent_model_follows_tier_leg(monkeypatch: pytest.MonkeyPatch) -> None:
    """子智能体继承总管档位：fast 走快腿、strong 走强腿，auto 回原稳定池。"""
    monkeypatch.setattr(settings, "master_fast_model", "", raising=False)
    monkeypatch.setattr(settings, "litellm_fallback_model", "meta/fast", raising=False)
    monkeypatch.setattr(settings, "litellm_model", "meta/strong", raising=False)
    monkeypatch.setattr(tier_mod, "default_chat_model_for", lambda _key: "pool/model")
    assert tier_mod.agent_model_for_tier("fast", "sid:agent") == "meta/fast"
    assert tier_mod.agent_model_for_tier("strong", "sid:agent") == "meta/strong"
    assert tier_mod.agent_model_for_tier("auto", "sid:agent") == "pool/model"
    assert tier_mod.agent_model_for_tier(None, "sid:agent") == "pool/model"


def test_agent_model_skips_retired_leg(monkeypatch: pytest.MonkeyPatch) -> None:
    """退役厂商的腿不许因为档位再被子智能体捡起来。"""
    monkeypatch.setattr(settings, "master_fast_model", "", raising=False)
    monkeypatch.setattr(settings, "litellm_fallback_model", "stepfun/old", raising=False)
    monkeypatch.setattr(tier_mod, "default_chat_model_for", lambda _key: "pool/model")
    assert tier_mod.agent_model_for_tier("fast", "sid:agent") == "pool/model"


def test_agent_fast_tier_prefers_dedicated_leg(monkeypatch: pytest.MonkeyPatch) -> None:
    """子智能体继承快档时同样走总管专用腿，而不是全局 fallback。"""
    monkeypatch.setattr(settings, "master_fast_model", "pool/glm-fast", raising=False)
    monkeypatch.setattr(
        settings, "litellm_fallback_model", "meta/global-fallback", raising=False
    )
    assert tier_mod.agent_model_for_tier("fast", "sid:agent") == "pool/glm-fast"


def test_current_tier_scope_is_reset(monkeypatch: pytest.MonkeyPatch) -> None:
    """档位只活在这一次对话的上下文里；出口复位后不许串到下一条请求。"""
    token = tier_mod.set_current_tier("fast")
    try:
        assert tier_mod.current_tier() == "fast"
    finally:
        tier_mod.reset_current_tier(token)
    assert tier_mod.current_tier() == "auto"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
