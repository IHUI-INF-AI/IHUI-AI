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


def test_user_tier_models_override_default_legs(monkeypatch: pytest.MonkeyPatch) -> None:
    """用户给档位单独指定模型时优先用它，未指定才回原部署默认腿。"""
    monkeypatch.setattr(settings, "litellm_model", "meta/strong-default", raising=False)
    monkeypatch.setattr(settings, "master_fast_model", "", raising=False)
    monkeypatch.setattr(settings, "litellm_fallback_model", "meta/fast-default", raising=False)
    models = {
        "auto": "meta/auto-chosen",
        "fast": "meta/fast-chosen",
        "strong": "meta/strong-chosen",
    }
    assert tier_mod.resolve_master_model("auto", env_model="meta/env", tier_models=models) == "meta/auto-chosen"
    assert tier_mod.resolve_master_model("fast", env_model="meta/env", tier_models=models) == "meta/fast-chosen"
    assert tier_mod.resolve_master_model("strong", env_model="meta/env", tier_models=models) == "meta/strong-chosen"
    assert tier_mod.resolve_master_model("strong", env_model="meta/env", tier_models={}) == "meta/strong-default"


def test_retired_user_tier_model_falls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    """退役厂商的模型即使被用户写进档位也不许回到主链。"""
    monkeypatch.setattr(settings, "litellm_model", "meta/strong-default", raising=False)
    out = tier_mod.resolve_master_model(
        "strong",
        env_model="meta/env",
        tier_models={"strong": "stepfun/old-model"},
    )
    assert out == "meta/strong-default"


def test_agent_inherits_user_tier_model_and_resets(monkeypatch: pytest.MonkeyPatch) -> None:
    """子智能体继承当前档位自定义模型；离开上下文后恢复自己的稳定池。"""
    monkeypatch.setattr(settings, "master_fast_model", "", raising=False)
    monkeypatch.setattr(settings, "litellm_fallback_model", "", raising=False)
    monkeypatch.setattr(tier_mod, "default_chat_model_for", lambda _key: "pool/model")
    token = tier_mod.set_current_tier("fast", {"fast": "meta/user-fast"})
    try:
        assert tier_mod.agent_model_for_tier("fast", "sid:agent") == "meta/user-fast"
    finally:
        tier_mod.reset_current_tier(token)
    assert tier_mod.agent_model_for_tier("fast", "sid:agent") == "pool/model"


def test_missing_env_uses_stable_default_master_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "litellm_model", "", raising=False)
    monkeypatch.delenv("MASTER_CHAT_MODEL", raising=False)
    assert tier_mod.resolve_master_model("auto") == tier_mod.DEFAULT_MASTER_CHAT_MODEL
    assert (
        tier_mod.DEFAULT_MASTER_CHAT_MODEL
        == "doubao/person-deepseek-v4-1-flash-261017"
    )


def test_legacy_weak_env_model_is_migrated_but_explicit_still_wins(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """生产 .env 若还留着旧弱模型，auto 档也不再落到它；显式 model 仍尊重用户。"""
    legacy = "account-pool:gemini/gemini-flash-lite-latest"
    assert (
        tier_mod.resolve_master_model("auto", env_model=legacy)
        == "doubao/person-deepseek-v4-1-flash-261017"
    )
    assert tier_mod.resolve_master_model("auto", explicit=legacy, env_model=legacy) == legacy


def test_master_fallback_chain_is_ordered_and_deduped() -> None:
    chain = tier_mod.master_fallback_models("doubao/person-deepseek-v4-1-flash-261017")
    # 2027-01-02：实测可用、零定价且能调用工具的模型放降级链首位，避免前序慢候选吃光
    # 整链 170 秒预算后仍轮不到可用兜底；其余直连候选保留在后按序降级。
    assert chain[0] == "openrouter/nvidia/nemotron-3.5-lightning:free"
    assert chain[1] == "loomy/deepseek-v4.1-flash-1214"
    assert chain[2] == "loomy/spark-x2.6"
    assert chain[3] == "workbuddy/hy4flash-free"
    assert chain[4] == "raccoon/sn-sensenova-6-9-flash"
    # step-5 是平台付费模型，零付费口径下必被拦截，不能再把队尾错误盖住真实冷却原因。
    assert "step-5" not in chain
    # OpenRouter 免费档只允许链首这一枚零定价兜底，不把其它同族免费档扩散进主降级链。
    assert all(
        "openrouter/" not in m or not m.endswith(":free") or m == chain[0]
        for m in chain
    )
    # 2026-12-30：除默认主模型外，个人池未共享的 doubao/person-* 别名已移出自动链。
    assert not any(
        m.startswith("doubao/person-") and m != tier_mod.DEFAULT_MASTER_CHAT_MODEL
        for m in chain
    )
    assert len(chain) == len(set(chain))
    # 主模型落到其它候选时，降级链仍优先回到默认档。
    other = tier_mod.master_fallback_models("loomy/spark-x2.6")
    assert other[0] == "doubao/person-deepseek-v4-1-flash-261017"
    # 主模型带强制账号池前缀时，也不重复放同款裸名候选。
    prefixed = tier_mod.master_fallback_models(
        "account-pool:doubao/person-deepseek-v4-1-flash-261017"
    )
    assert "doubao/person-deepseek-v4-1-flash-261017" not in prefixed
    # 用户显式点名模型：不追加降级链。
    assert (
        tier_mod.master_fallback_models(
            "deepseek-v4-pro", explicit="deepseek-v4-pro"
        )
        == []
    )


def test_master_fallback_chain_skips_retired_models() -> None:
    assert all(
        not tier_mod.is_retired_model(m)
        for m in tier_mod.master_fallback_models("kimi-k3.1-pro")
    )


def test_master_model_plan_demotes_cooling_primary_and_recovers() -> None:
    tier_mod._MODEL_COOLDOWN_UNTIL.clear()
    try:
        tier_mod.mark_master_model_unhealthy(
            "doubao/person-deepseek-v4-1-flash-261017",
            cooldown_s=60,
        )
        primary, rest = tier_mod.master_model_plan(
            "doubao/person-deepseek-v4-1-flash-261017"
        )
        assert primary == "openrouter/nvidia/nemotron-3.5-lightning:free"
        assert rest[-1] == "doubao/person-deepseek-v4-1-flash-261017"
        assert "openrouter/nvidia/nemotron-3.5-lightning:free" not in rest
        tier_mod.mark_master_model_healthy(
            "doubao/person-deepseek-v4-1-flash-261017"
        )
        assert not tier_mod.is_master_model_cooling(
            "doubao/person-deepseek-v4-1-flash-261017"
        )
        primary_again, _ = tier_mod.master_model_plan(
            "doubao/person-deepseek-v4-1-flash-261017"
        )
        assert primary_again == "doubao/person-deepseek-v4-1-flash-261017"
    finally:
        tier_mod._MODEL_COOLDOWN_UNTIL.clear()


@pytest.mark.asyncio
async def test_im_bridge_master_inherits_user_tier_and_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """IM 渠道的总管同样按用户当前档位/自选模型跑，并把档位上下文传给子智能体。"""
    from app.services import im_bridge as im_mod
    from app.services import master_persona_prefs as persona_mod

    persona = persona_mod.MasterPersona(
        model_tier="strong", model_strong="qoder/gfmodel"
    )

    async def fake_persona(_user_id):
        return persona

    monkeypatch.setattr(persona_mod, "get_master_persona", fake_persona)
    captured: dict[str, object] = {}

    async def fake_with_model(self, user_id, platform, chat_id, text, master_model):
        captured["model"] = master_model
        captured["tier"] = tier_mod.current_tier()
        captured["models"] = dict(tier_mod.current_tier_models())
        return True

    monkeypatch.setattr(
        im_mod.ImBridgeService, "_handle_master_message_with_model", fake_with_model
    )
    ok = await im_mod.ImBridgeService()._handle_master_message(
        "user-1", "feishu", "chat-1", "帮我查一下"
    )
    assert ok is True
    assert captured == {
        "model": "qoder/gfmodel",
        "tier": "strong",
        "models": {"auto": None, "fast": None, "strong": "qoder/gfmodel"},
    }
    assert tier_mod.current_tier() == "auto"


@pytest.mark.asyncio
async def test_voice_fastest_uses_user_fast_tier_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """语音最快档也认用户为快档单独指定的模型，子智能体上下文同步带上。"""
    from app.routers import voice_stream
    from app.services import master_persona_prefs as persona_mod

    persona = persona_mod.MasterPersona(
        model_tier="fast", model_fast="qoder/gfmodel"
    )

    async def fake_persona(_user_id):
        return persona

    monkeypatch.setattr(persona_mod, "get_master_persona", fake_persona)
    seen: list[tuple[str, dict[str, str | None]]] = []

    async def fake_engine(thread_id, text, user_id, role_id, screen_context=""):
        seen.append(
            (tier_mod.current_tier(), dict(tier_mod.current_tier_models()))
        )
        return "ok"

    monkeypatch.setattr(voice_stream, "_engine_prompt", fake_engine)
    thread_id = "th_voice_fast_model"
    voice_stream._VOICE_MODEL_SPEED[thread_id] = ("vsl", "fastest")
    try:
        assert (
            await voice_stream._voice_model_override(thread_id, "u1")
            == "qoder/gfmodel"
        )
        assert (
            await voice_stream._voice_engine_prompt(thread_id, "你好", "u1", 1)
            == "ok"
        )
    finally:
        voice_stream._VOICE_MODEL_SPEED.pop(thread_id, None)
    assert seen == [
        (
            "fast",
            {"auto": None, "fast": "qoder/gfmodel", "strong": None},
        )
    ]
    assert tier_mod.current_tier() == "auto"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
