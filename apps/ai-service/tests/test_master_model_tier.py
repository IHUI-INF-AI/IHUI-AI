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
    monkeypatch.setattr(settings, "litellm_fallback_model", "meta/fast", raising=False)
    out = tier_mod.resolve_master_model("fast", env_model="meta/env")
    assert out == "meta/fast"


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
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
