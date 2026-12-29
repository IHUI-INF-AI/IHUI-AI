# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""平台付费模型授权门测试（2026-12-22）。"""

from __future__ import annotations

import json

import pytest

from app.core import paid_channel_policy as policy_mod


def test_parse_policy_defaults_to_deny_on_missing_or_bad_value():
    for raw in (None, "", "not-json", "[]", json.dumps({})):
        p = policy_mod.parse_paid_channel_policy(raw)
        assert p["allow_paid_channels"] is False
        assert p["allowed_models"] == []


def test_parse_policy_reads_allowlist_and_dedupes():
    raw = json.dumps(
        {
            "allowPaidChannels": True,
            "allowedModels": [
                {"providerCode": "swiftapi", "modelId": "glm-5.4"},
                {"providerCode": "SWIFTAPI", "modelId": "GLM-5.4"},
                {"providerCode": "", "modelId": "x"},
            ],
            "note": "仅测一个模型",
            "updatedAt": "2026-12-22T00:00:00Z",
        }
    )
    p = policy_mod.parse_paid_channel_policy(raw)
    assert p["allow_paid_channels"] is True
    assert p["allowed_models"] == [{"provider_code": "swiftapi", "model_id": "glm-5.4"}]
    assert p["note"] == "仅测一个模型"


def test_allowlist_matches_provider_and_full_or_bare_model_name():
    p = policy_mod.parse_paid_channel_policy(
        json.dumps(
            {
                "allowPaidChannels": True,
                "allowedModels": [{"providerCode": "swiftapi", "modelId": "glm-5.4"}],
            }
        )
    )
    assert policy_mod.is_model_in_allowlist(p, "swiftapi", "glm-5.4")
    assert policy_mod.is_model_in_allowlist(p, "swiftapi", "swiftapi/glm-5.4")
    # 另一个付费渠道的同名模型不因名字相同被顺带放行
    assert not policy_mod.is_model_in_allowlist(p, "zhipu", "glm-5.4")
    assert not policy_mod.is_model_in_allowlist(p, "swiftapi", "glm-5.3")


async def test_policy_loader_fails_closed_when_db_unavailable(monkeypatch):
    policy_mod.clear_paid_channel_policy_cache()

    async def _boom():
        raise RuntimeError("db down")

    monkeypatch.setattr("app.core.db_pool.get_shared_pool", _boom)
    p = await policy_mod.load_paid_channel_policy(force_refresh=True)
    assert p["allow_paid_channels"] is False
    assert p["allowed_models"] == []
    policy_mod.clear_paid_channel_policy_cache()


async def test_eval_instance_cannot_use_paid_even_if_allowlisted(monkeypatch):
    policy_mod.clear_paid_channel_policy_cache()
    allow = policy_mod.parse_paid_channel_policy(
        json.dumps(
            {
                "allowPaidChannels": True,
                "allowedModels": [{"providerCode": "swiftapi", "modelId": "glm-5.4"}],
            }
        )
    )

    async def _load(*, force_refresh=False):
        return allow

    monkeypatch.setattr(policy_mod, "load_paid_channel_policy", _load)
    monkeypatch.setattr(policy_mod, "_is_eval_instance", lambda: True)
    assert await policy_mod.is_paid_model_allowed("swiftapi", "glm-5.4") is False
    with pytest.raises(policy_mod.PaidChannelNotAuthorizedError):
        await policy_mod.assert_paid_model_allowed("swiftapi", "glm-5.4")


async def test_free_and_local_providers_bypass_paid_gate(monkeypatch):
    monkeypatch.setattr(policy_mod, "_is_eval_instance", lambda: True)
    assert await policy_mod.is_paid_model_allowed("pollinations", "pollinations/openai") is True
    assert await policy_mod.is_paid_model_allowed("ollama", "ollama/qwen3") is True
    assert await policy_mod.is_paid_model_allowed("anything", "llm7/model") is True
    assert await policy_mod.is_paid_model_allowed("ihui_relay", "ihui_relay/DeepSeek-V4.1-Flash") is True
    # 账号池全部平台都是零平台采购成本：doubao 曾被漏掉，导致语音直连豆包被误判付费拦截。
    for relay_provider in (
        "trae",
        "workbuddy",
        "codearts",
        "qoder",
        "codex",
        "opencode",
        "minimax",
        "zcode",
        "loomy",
        "doubao",
        "lingma",
        "grokbot",
        "raccoon",
        "cursor",
    ):
        assert await policy_mod.is_paid_model_allowed(
            relay_provider, f"{relay_provider}/test-model"
        ) is True
    # 平台采购成本为 0 的智谱免费模型放行；智谱同厂商付费模型仍必须被拦截。
    assert await policy_mod.is_paid_model_allowed("zhipu", "glm-4.5-flash") is True
    assert await policy_mod.is_paid_model_allowed("zhipu", "glm-4-flash-250414") is True
    assert await policy_mod.is_paid_model_allowed("zhipu", "glm-4.1v-thinking-flash") is True
    assert await policy_mod.is_paid_model_allowed("zhipu", "glm-4v-flash") is True
    assert await policy_mod.is_paid_model_allowed("zhipu", "glm-z1-flash") is True
    assert await policy_mod.is_paid_model_allowed("zhipu", "glm-5.2") is False
    # OpenRouter 零价变体与 Node 侧同口径放行。
    assert await policy_mod.is_paid_model_allowed("openrouter", "liquid/lfm-3-1.7b:free") is True
    assert await policy_mod.is_paid_model_allowed("openrouter", "openai/gpt-5.4") is False
    assert await policy_mod.is_paid_model_allowed("swiftapi", "glm-5.4") is False


async def test_llm_direct_blocks_unauthorized_paid_provider(monkeypatch):
    from app.core import llm_direct

    async def _deny(provider_code, model):
        raise policy_mod.PaidChannelNotAuthorizedError(model, provider_code)

    monkeypatch.setattr(policy_mod, "assert_paid_model_allowed", _deny)
    with pytest.raises(policy_mod.PaidChannelNotAuthorizedError):
        async for _ in llm_direct.stream_reply(
            [{"role": "user", "content": "hi"}],
            model="swiftapi/glm-5.4",
        ):
            pass


async def test_resolve_blocks_platform_paid_config_and_continues_to_free_paths(monkeypatch):
    from app.core import llm_gateway as gw_mod

    gw = gw_mod.LLMGateway()

    async def _db(model, owner_uuid=None, *, owner_only=False):
        if owner_only:
            return None
        return ("sk-swift", "https://api.x6m6x.com/v1", "openai/glm-5.4", 2)

    async def _deny(provider_code, model):
        return False

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db)
    monkeypatch.setattr(gw_mod, "_paid_model_allowed_for_resolve", _deny)
    monkeypatch.setattr(
        gw_mod,
        "_resolve_provider_code",
        lambda model: _async_value("swiftapi"),
    )
    monkeypatch.setattr(gw_mod, "account_pool_resolution", lambda *a, **k: None)
    monkeypatch.setattr(gw_mod, "gateway_model_of", lambda model: None)
    monkeypatch.setattr(
        gw_mod.KeyPoolSelector,
        "model_to_provider_code",
        staticmethod(lambda model: "swiftapi"),
    )

    async def _no_select(provider_code):
        return None

    monkeypatch.setattr(gw_mod.KeyPoolSelector, "select_key", staticmethod(_no_select))
    monkeypatch.setattr(gw, "_resolve_provider", lambda model: (None, None, None))

    with pytest.raises(policy_mod.PaidChannelNotAuthorizedError) as ei:
        await gw._resolve("glm-5.4", owner_uuid=None)
    assert ei.value.provider_code == "swiftapi"


async def test_resolve_allows_allowlisted_platform_model(monkeypatch):
    from app.core import llm_gateway as gw_mod

    gw = gw_mod.LLMGateway()

    async def _db(model, owner_uuid=None, *, owner_only=False):
        if owner_only:
            return None
        return ("sk-swift", "https://api.x6m6x.com/v1", "openai/glm-5.4", 2)

    async def _allow(provider_code, model):
        return provider_code == "swiftapi" and model.endswith("glm-5.4")

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db)
    monkeypatch.setattr(gw_mod, "_paid_model_allowed_for_resolve", _allow)
    monkeypatch.setattr(
        gw_mod,
        "_resolve_provider_code",
        lambda model: _async_value("swiftapi"),
    )
    resolved = await gw._resolve("glm-5.4", owner_uuid=None)
    assert resolved[0] == "sk-swift"
    assert resolved[4] == 2


async def test_resolve_keeps_user_private_byok_outside_platform_gate(monkeypatch):
    from app.core import llm_gateway as gw_mod

    gw = gw_mod.LLMGateway()

    async def _db(model, owner_uuid=None, *, owner_only=False):
        if owner_only:
            return ("sk-user-own", "https://user.example/v1", "openai/glm-5.4", 99)
        return None

    async def _deny(provider_code, model):
        return False

    monkeypatch.setattr(gw_mod, "_resolve_from_db", _db)
    monkeypatch.setattr(gw_mod, "_paid_model_allowed_for_resolve", _deny)
    resolved = await gw._resolve("glm-5.4", owner_uuid="user-1")
    assert resolved[0] == "sk-user-own"
    assert resolved[4] == 99


def _mint_consent(owner: str, models: list[dict[str, str]], ttl: int = 120, secret: str = "test-secret") -> str:
    import time

    import jwt

    now = int(time.time())
    return jwt.encode(
        {
            "type": "paid-channel-consent",
            "sub": owner,
            "aud": "ihui-paid-channel-consent",
            "iat": now,
            "exp": now + ttl,
            "allowedModels": models,
        },
        secret,
        algorithm="HS256",
    )


def test_runtime_consent_token_only_covers_selected_models_and_owner(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", "test-secret")
    token = _mint_consent("user-1", [{"providerCode": "swiftapi", "modelId": "glm-5.4"}])
    assert policy_mod.verify_paid_consent_token(token, "user-1") == [
        {"provider_code": "swiftapi", "model_id": "glm-5.4"}
    ]
    assert policy_mod.verify_paid_consent_token(token, "user-2") is None
    assert policy_mod.verify_paid_consent_token("", "user-1") is None
    assert policy_mod.verify_paid_consent_token("bad-token", "user-1") is None
    with policy_mod.paid_consent_scope(token, "user-1"):
        assert policy_mod.is_model_in_consent("swiftapi", "glm-5.4")
        assert policy_mod.is_model_in_consent("swiftapi", "swiftapi/glm-5.4")
        assert not policy_mod.is_model_in_consent("swiftapi", "glm-5.3")
        assert not policy_mod.is_model_in_consent("zhipu", "glm-5.4")
    assert not policy_mod.is_model_in_consent("swiftapi", "glm-5.4")


def test_system_worker_context_accepts_valid_consent_without_placeholder_owner(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", "test-secret")
    monkeypatch.setattr(settings, "system_owner_uuid", "00000000-0000-0000-0000-000000000000")
    token = _mint_consent("user-1", [{"providerCode": "openrouter", "modelId": "gpt-x"}])
    assert policy_mod.verify_paid_consent_token(token, None) is None
    assert policy_mod.verify_paid_consent_token(token, None, trust_unbound_subject=True) == [
        {"provider_code": "openrouter", "model_id": "gpt-x"}
    ]
    with policy_mod.paid_consent_scope(token, None, trust_unbound_subject=True):
        assert policy_mod.is_model_in_consent("openrouter", "gpt-x")
        assert not policy_mod.is_model_in_consent("openrouter", "gpt-y")


async def test_assert_paid_model_allowed_accepts_bound_single_turn_consent(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "jwt_secret", "test-secret")
    async def _deny(provider_code, model):
        return False

    monkeypatch.setattr(policy_mod, "_is_eval_instance", lambda: False)
    monkeypatch.setattr(policy_mod, "is_paid_model_allowed", _deny)
    token = _mint_consent("user-1", [{"providerCode": "swiftapi", "modelId": "glm-5.4"}])
    with policy_mod.paid_consent_scope(token, "user-1"):
        await policy_mod.assert_paid_model_allowed("swiftapi", "glm-5.4")
        with pytest.raises(policy_mod.PaidChannelNotAuthorizedError):
            await policy_mod.assert_paid_model_allowed("swiftapi", "glm-5.3")


def test_paid_channel_error_payload_matches_node_contract():
    exc = policy_mod.PaidChannelNotAuthorizedError("glm-5.4", "swiftapi")
    assert exc.to_payload() == {
        "code": 403,
        "message": "平台付费模型「glm-5.4」尚未获得管理员授权，已拦截",
        "errorCode": "PAID_CHANNEL_NOT_AUTHORIZED",
        "providerCode": "swiftapi",
        "modelId": "glm-5.4",
    }


async def _async_value(value):
    return value
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
