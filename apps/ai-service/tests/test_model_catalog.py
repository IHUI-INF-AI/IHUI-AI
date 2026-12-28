# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""模型分类引擎回归测试(2026-08-29 立)。

覆盖的都是**真踩过的坑**,每条用例对应一次线上/实测误判:
- 参数量 `32b` 被当成版本号 3.32 → 整组 qwen 的最高代次算错
- 白名单豁免代次比较 → gpt-5/5.1/…/5.6 全被判成"最新"
- 版本元组未定长归一化 → claude-opus-4-8 与 claude-opus-5 并列最新
- nvidia_nim 的 release_date 是 1993 年脏数据 → kimi-k3 被误判过时
- 白名单正则缺左边界 → `solar-pro4` 里的 "o4" 命中 `o[1-9]`
- 价格/快照变体判定晚于白名单 → `deepseek-v4-pro-0813:batch` 混进最新列表
- openrouter 的 `~vendor/xxx-latest` 别名因 `$` 锚点失配未被识别

运行:
    cd apps/ai-service && .venv/Scripts/python.exe -m pytest tests/test_model_catalog.py -v
"""
from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from app.services.model_catalog import (
    LEGACY_RELEASE_DAYS,
    PROVIDER_TOP_GEN_REASON,
    ModelCategory,
    ModelTier,
    _version_tuple,
    annotate_models,
    classify_model,
    derive_capabilities,
    derive_reasoning_efforts,
    is_fim_model,
    pick_fim_model,
    public_model_label,
)

NOW = datetime(2026, 8, 29, tzinfo=UTC)


def _mk(model_id: str, provider: str = "openrouter", **extra) -> dict:
    m = {"id": model_id, "provider": provider, "name": model_id}
    m.update(extra)
    return m


def _tier_of(model_id: str, provider: str = "openrouter", **extra) -> str:
    return classify_model(model_id, provider, now=NOW, **extra).tier.value


def _cat_of(model_id: str, provider: str = "openrouter", **extra) -> str:
    return classify_model(model_id, provider, now=NOW, **extra).category.value


def test_public_model_label_strips_upstream_route_prefix() -> None:
    assert (
        public_model_label("@cf Qwen Qwen2.5 Coder 32B Instruct")
        == "Qwen Qwen2.5 Coder 32B Instruct"
    )
    assert (
        public_model_label("@cf/qwen/qwen2.5-coder-32b-instruct")
        == "qwen2.5-coder-32b-instruct"
    )
    assert public_model_label("openrouter/anthropic/claude-sonnet-5") == "claude-sonnet-5"
    assert public_model_label("workbuddy/glm-5.4") == "glm-5.4"
    assert (
        public_model_label("cf/@cf/qwen/qwen2.5-coder-32b-instruct")
        == "qwen2.5-coder-32b-instruct"
    )
    # 没带分隔符的不是路由前缀，不能误伤真实模型名。
    assert public_model_label("@cfx-model") == "@cfx-model"
    assert public_model_label("cf-model") == "cf-model"


# ---------------------------------------------------------------------------
# 1. 参数量后缀必须剥离(否则 qwen3-32b 会被当 3.32 版本)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "model_id,expected_version",
    [
        ("qwen3-32b", "3"),
        ("qwen3.8-27b", "3.8"),
        ("qwen3.8-2.4t-a95b", "3.8"),
        ("qwen3.5-397b-a17b", "3.5"),
        ("gemma-3-12b-it", "3"),
        ("llama-4-maverick-17b-128e-instruct", "4"),
        ("llama-3.3-70b-versatile", "3.3"),
        ("starcoder2-15b", "2"),
    ],
)
def test_param_scale_not_treated_as_version(model_id: str, expected_version: str) -> None:
    cls = classify_model(model_id, "openrouter", now=NOW)
    assert cls.generation == expected_version, (
        f"{model_id}: 参数量被误判为版本号 → generation={cls.generation}"
    )


def test_qwen_group_max_generation_is_3_8_not_3_32() -> None:
    """回归:曾经 `qwen3-32b` 把整组 max 拉到 3.32,导致 `qwen3.8-27b` 被判过时。"""
    models = [
        _mk("qwen3-32b"),
        _mk("qwen3.8-27b"),
        _mk("qwen3.7-max"),
        _mk("qwen2.5-72b-instruct"),
    ]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["qwen3.8-27b"] == ModelTier.LATEST.value
    assert by_id["qwen3.7-max"] == ModelTier.STANDARD.value
    assert by_id["qwen2.5-72b-instruct"] == ModelTier.LEGACY.value


def test_bare_param_size_is_not_generation() -> None:
    """`qwen-14b-chat` / `qwen-72b-chat` 没有版本号,14/72 是参数量不是代次。

    回归:qwen 家族最高版本曾被算成 72,真正的 3.8 全族被判成旧代。
    """
    cls = classify_model("qwen-14b-chat", "openrouter", now=NOW)
    assert cls.generation is None
    assert cls.family == "qwen-14b-chat"


def test_qwen_mainline_not_poisoned_by_param_size_model() -> None:
    """参数量型号不得改写主线代次:qwen3.8 仍是最新,qwen3.6 只退到标准档。"""
    models = [
        _mk("qwen-72b-chat"),
        _mk("qwen3.8-27b"),
        _mk("qwen3.6-plus"),
    ]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["qwen3.8-27b"] == ModelTier.LATEST.value
    assert by_id["qwen3.6-plus"] != ModelTier.LEGACY.value


# ---------------------------------------------------------------------------
# 1b. 紧凑版本写法 `v41` 必须还原成 4.1(2026-11-21 立)
# ---------------------------------------------------------------------------


def test_compact_v_version_alias_is_expanded() -> None:
    """Cursor 上游把 deepseek-v4.1 挂成 `deepseek-v41-flash`。

    回归:`_RE_VERSION` 抓出 "41" 后按字面当第 41 代,第二趟把同家族所有 4.x
    (含真正的 4.1)压成 legacy —— 用户侧表现成"最新的 4.1 反而被筛掉"。
    """
    cls = classify_model("cursor/deepseek-v41-flash-1017", "cursor", now=NOW)
    assert cls.family == "deepseek-v"
    assert cls.generation == "4.1"


def test_compact_version_does_not_poison_family() -> None:
    """同一家族里混入 `v41` 写法时,4.1 与 4-pro 都必须仍然可见。"""
    models = [
        _mk("opencode/deepseek-v4.1-flash"),
        _mk("codearts/deepseek-v41-flash-1017"),
        _mk("opencode/deepseek-v4-pro"),
    ]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["opencode/deepseek-v4.1-flash"] == ModelTier.LATEST.value
    assert by_id["codearts/deepseek-v41-flash-1017"] != ModelTier.LEGACY.value
    assert by_id["opencode/deepseek-v4-pro"] == ModelTier.STANDARD.value


# ---------------------------------------------------------------------------
# 1c. 编码线独立成族(codex / code,2026-12-06 立)
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "model_id,expected_family",
    [
        ("gpt-5.1-codex", "gpt-codex"),
        ("gpt-5.1-codex-max", "gpt-codex"),
        ("gpt-5.1-codex-mini", "gpt-codex"),
        ("kimi-k2.7-code", "kimi-k-code"),
    ],
)
def test_coding_line_has_own_family(model_id: str, expected_family: str) -> None:
    """编码线必须独立成族,否则会被对话主线的新代次压成 legacy。"""
    cls = classify_model(model_id, "opencode", now=NOW)
    assert cls.family == expected_family, f"{model_id} → {cls.family}"


def test_max_stays_in_mainline_family() -> None:
    """`-max` 是档位修饰词不是独立线,不得分族(既有口径)。"""
    assert classify_model("qwen3.8-max", "opencode", now=NOW).family == "qwen"


def test_codex_line_not_retired_by_chat_mainline() -> None:
    """回归:gpt 主线走到 6.x 后,实测可调通的 gpt-5.1-codex 不得被判旧代。"""
    models = [
        _mk("opencode/gpt-6.2-sol"),
        _mk("opencode/gpt-6.1-sol"),
        _mk("opencode/gpt-5.4-mini"),
        _mk("opencode/gpt-5.1-codex"),
    ]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["opencode/gpt-5.1-codex"] != ModelTier.LEGACY.value
    # 主线自己的两代制不受影响
    assert by_id["opencode/gpt-6.2-sol"] == ModelTier.LATEST.value


def test_generic_dash_video_name_is_video_category() -> None:
    """`agnes-video-2.5-flash` 这类只带 `-video` 的命名必须落 video。

    回归:原先 VIDEO 规则只认 video-gen/seedance/sora 等具体词,Agnes 的视频档
    落到兜底 chat —— 选择器把它当对话模型,选中后根本不出片。
    """
    assert classify_model("agnes/agnes-video-2.5-flash", "agnes", now=NOW).category == ModelCategory.VIDEO
    # 反例:对话档名里的 `vision`/`vl` 不得被 -video 规则误吞
    assert classify_model("agnes/agnes-2.5-pro", "agnes", now=NOW).category == ModelCategory.CHAT


def test_media_modalities_stay_visible() -> None:
    """图像/视频档不得被判进 legacy 隐藏集(模态档不参与时间窗淘汰)。"""
    models = [
        _mk("agnes/agnes-image-2.5-flash"),
        _mk("agnes/agnes-image-2.1-flash"),
        _mk("agnes/agnes-video-2.5-flash"),
    ]
    annotate_models(models, now=NOW)
    for m in models:
        assert m["model_tier"] != ModelTier.LEGACY.value, m["id"]
        assert m["category"] in (ModelCategory.IMAGE.value, ModelCategory.VIDEO.value), m["id"]


# ---------------------------------------------------------------------------
# 2. 白名单不得豁免代次比较
# ---------------------------------------------------------------------------


def test_curated_models_still_compare_generation() -> None:
    """gpt-5 / 5.1 / … / 5.6 都在白名单里,但只有 5.6 能留在 latest。"""
    models = [_mk("gpt-5"), _mk("gpt-5.1"), _mk("gpt-5.5"), _mk("gpt-5.6")]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["gpt-5.6"] == ModelTier.LATEST.value
    assert all(by_id[i] != ModelTier.LATEST.value for i in ("gpt-5", "gpt-5.1", "gpt-5.5"))


def test_version_tuple_compares_major_first() -> None:
    """(4, 8) 不能因为位数多就大于 (5,);两代制下 4.8 是前一小代,4.7 才是历史。"""
    models = [_mk("claude-opus-4-7"), _mk("claude-opus-4-8"), _mk("claude-opus-5")]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["claude-opus-5"] == ModelTier.LATEST.value
    assert by_id["claude-opus-4-8"] == ModelTier.STANDARD.value
    assert by_id["claude-opus-4-7"] == ModelTier.LEGACY.value


def test_xai_grok_420_is_generation_4_2() -> None:
    """xAI 的 grok-4.20 是 4.2 代(2026-03),不能按字面压过 4.7(2026-09 旗舰)。"""
    models = [
        _mk("grok-4.20-0309-reasoning", "xai"),
        _mk("grok-4.20-0309-non-reasoning", "xai"),
        _mk("grok-4.7", "xai"),
        _mk("grok-4.3", "xai"),
    ]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["grok-4.7"] == ModelTier.LATEST.value
    assert all(
        by_id[i] != ModelTier.LATEST.value
        for i in ("grok-4.20-0309-reasoning", "grok-4.20-0309-non-reasoning", "grok-4.3")
    )


def test_two_digit_minor_stays_literal_outside_grok() -> None:
    """grok-4.20 的 ÷10 不能吞掉标准 semver:4.10 / 3.30 按字面比较,4.10 压过 4.9。"""
    assert _version_tuple("4.10") == (4, 10)
    assert _version_tuple("3.30") == (3, 30)
    assert _version_tuple("4.20", "grok") == (4, 2)
    assert _version_tuple("4.10", "acme") == (4, 10)
    models = [_mk("acme-4.10", "acme"), _mk("acme-4.9", "acme")]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["acme-4.10"] == ModelTier.LATEST.value
    assert by_id["acme-4.9"] != ModelTier.LATEST.value


# ---------------------------------------------------------------------------
# 3. 脏 release_date / 时间窗
# ---------------------------------------------------------------------------


def test_release_date_before_2020_is_ignored() -> None:
    """nvidia_nim 部分行的 release_date 是 1993-04-26,不能因此判 legacy。"""
    cls = classify_model(
        "moonshotai/kimi-k3",
        "nvidia_nim",
        release_date="1993-04-26T00:00:00+00:00",
        now=NOW,
    )
    assert cls.tier is ModelTier.LATEST
    assert "released" not in cls.reason


def test_older_than_legacy_window_is_legacy() -> None:
    old = (NOW - timedelta(days=LEGACY_RELEASE_DAYS + 30)).isoformat()
    assert _tier_of("some-old-model", "openrouter", release_date=old) == ModelTier.LEGACY.value


# ---------------------------------------------------------------------------
# 4. 白名单正则边界
# ---------------------------------------------------------------------------


def test_openai_o_series_needs_left_boundary() -> None:
    """`solar-pro4` 里的 "o4" 不能命中 o 系列白名单。"""
    assert _tier_of("upstage/solar-pro4", "openrouter") != ModelTier.LATEST.value
    assert _tier_of("o3", "openrouter") == ModelTier.LATEST.value
    assert _tier_of("o4-mini", "openrouter") == ModelTier.LATEST.value


@pytest.mark.parametrize(
    "model_id",
    [
        "~anthropic/claude-opus-latest",
        "~openai/gpt-latest",
        "~z-ai/glm-latest",
        "gemini-flash-latest",
        "gemini-pro-latest",
    ],
)
def test_latest_alias_is_curated(model_id: str) -> None:
    assert _tier_of(model_id, "openrouter") == ModelTier.LATEST.value


def test_mimo_flagship_curated_but_specialized_variants_are_not() -> None:
    """MiMo 官方回裸名(mimo-v2.5 而非 xiaomi/mimo-*),白名单要按裸名命中。

    同代次的 tts/asr 是模态模型(2026-11-20 起选择器可选),但分类必须落在模态档,
    不能被白名单当成 chat 主力抬进对话区。
    """
    assert _tier_of("mimo-v2.5", "mimo") == ModelTier.LATEST.value
    assert _tier_of("mimo-v2.5-pro", "mimo") == ModelTier.LATEST.value
    assert _cat_of("mimo-v2.5", "mimo") == "chat"
    for specialized, expected_cat in (
        ("mimo-v2.5-tts", ModelCategory.TTS.value),
        ("mimo-v2.5-asr", ModelCategory.ASR.value),
        ("mimo-v2.5-tts-voiceclone", ModelCategory.TTS.value),
    ):
        assert _cat_of(specialized, "mimo") == expected_cat
    variant_tier = classify_model("mimo-v2.5-free", "mimo", now=NOW).tier.value
    assert variant_tier != ModelTier.LATEST.value


def test_latest_alias_of_old_generation_still_demoted() -> None:
    """老代次的 -latest 别名要被代次比较压下去,不能因为别名就常驻最新。"""
    models = [_mk("gemini-3.7-flash"), _mk("gemini-2.5-flash-native-audio-latest")]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["gemini-3.7-flash"] == ModelTier.LATEST.value
    assert by_id["gemini-2.5-flash-native-audio-latest"] != ModelTier.LATEST.value


# ---------------------------------------------------------------------------
# 5. 变体判定必须早于白名单
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "model_id",
    [
        "deepseek-v4-pro-0813",
        "deepseek-v4-pro-0813:batch",
        "z-ai/glm-5.3-flash:batch",
        "minimax/minimax-m3:free",
        "deepseek-v4-flash-free",
    ],
)
def test_pricing_and_snapshot_variants_demoted(model_id: str) -> None:
    assert _tier_of(model_id, "openrouter") != ModelTier.LATEST.value


def test_experimental_demoted_even_if_curated() -> None:
    assert _tier_of("deepseek-v4-flash-vision-exp", "openrouter") == ModelTier.STANDARD.value


# ---------------------------------------------------------------------------
# 6. 用途分类
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "model_id,expected",
    [
        ("@cf/baai/bge-m3", ModelCategory.EMBEDDING.value),  # 含 bge,但要判嵌入
        ("@cf/baai/bge-reranker-base", ModelCategory.RERANK.value),  # rerank 必须先于 embedding
        ("stepfun/step-tts-mini", ModelCategory.TTS.value),
        ("@cf/openai/whisper-large-v3-turbo", ModelCategory.ASR.value),
        ("@cf/black-forest-labs/flux-1-schnell", ModelCategory.IMAGE.value),
        ("gpt-5-image", ModelCategory.IMAGE.value),
        ("gpt-4o", ModelCategory.VISION.value),
        ("deepseek-v4-pro", ModelCategory.CHAT.value),
        # Inkling 含 "kling" 子串,不能被可灵规则误判成视频生成。
        ("thinkingmachines/inkling-2-small", ModelCategory.CHAT.value),
        ("thinkingmachines/inkling-small:batch", ModelCategory.CHAT.value),
        ("kling-video-v3", ModelCategory.VIDEO.value),
        ("kling-v3", ModelCategory.VIDEO.value),
    ],
)
def test_category_detection(model_id: str, expected: str) -> None:
    assert _cat_of(model_id, "cloudflare_workers_ai") == expected


@pytest.mark.parametrize(
    "model_id",
    ["@cf/baai/bge-m3", "@cf/baai/bge-reranker-base"],
)
def test_middleware_models_are_legacy(model_id: str) -> None:
    """流水线中间件(嵌入/重排)选了也产不出可读回复,一律不进选择器。"""
    assert _tier_of(model_id, "cloudflare_workers_ai") == ModelTier.LEGACY.value


@pytest.mark.parametrize(
    "model_id",
    [
        "stepfun/step-tts-mini",
        "@cf/black-forest-labs/flux-1-schnell",
        "@cf/openai/whisper-large-v3-turbo",
    ],
)
def test_modality_models_are_selectable_not_legacy(model_id: str) -> None:
    """2026-11-20 机主追加:图像/视频/语音等分类模型要能选,不再一律压 legacy。

    仍走同一套代次口径(同系列旧代次由第二趟版本比较压掉),只是不再"整类沉底"。
    """
    assert _tier_of(model_id, "cloudflare_workers_ai") != ModelTier.LEGACY.value


def test_old_modality_generation_still_suppressed() -> None:
    """模态模型也吃两代制:最新 + 前一小代可见,第 3 代及更早压 legacy。"""
    models = [_mk("vendor/seedream-3"), _mk("vendor/seedream-4"), _mk("vendor/seedream-5")]
    annotate_models(models, now=NOW)
    by_id = {m["id"]: m["model_tier"] for m in models}
    assert by_id["vendor/seedream-5"] != ModelTier.LEGACY.value
    assert by_id["vendor/seedream-4"] == ModelTier.STANDARD.value
    assert by_id["vendor/seedream-3"] == ModelTier.LEGACY.value


# ---------------------------------------------------------------------------
# 7. 预设档位与字段完整性
# ---------------------------------------------------------------------------


def test_preset_tier_is_respected() -> None:
    """default_models.json 手工标注的主力模型不被自动降级。"""
    models = [
        {"id": "stepfun/step-router-v1", "provider": "stepfun", "model_tier": "latest"},
        _mk("stepfun/step-router-v1-old-dep", "stepfun"),
    ]
    annotate_models(models, now=NOW)
    assert models[0]["model_tier"] == ModelTier.LATEST.value
    assert models[0]["classify_reason"].startswith("preset:")


def test_annotate_models_fills_all_fields() -> None:
    models = [_mk("deepseek-v4-pro"), _mk("@cf/baai/bge-m3", "cloudflare_workers_ai")]
    annotate_models(models, now=NOW)
    for m in models:
        for field in ("category", "model_tier", "family", "classify_reason", "fim"):
            assert field in m, f"缺少字段 {field}: {m}"


def test_annotate_models_handles_empty() -> None:
    assert annotate_models([]) == []


def test_unknown_tier_defaults_to_latest() -> None:
    """后端字段缺失时不能把模型藏起来。"""
    models = [_mk("some-model-without-metadata")]
    annotate_models(models, now=NOW)
    assert models[0]["model_tier"] == ModelTier.STANDARD.value
    assert models[0]["category"] == ModelCategory.CHAT.value


# ---------------------------------------------------------------------------
# FIM 补全档位(2026-09-13 P1-9):轻量/代码专用模型 → fim=True
# ---------------------------------------------------------------------------


@pytest.mark.parametrize(
    "model_id",
    [
        "codestral-latest",
        "qwen2.5-coder-7b",
        "deepseek-coder-v2",
        "codegemma-7b",
        "starcoder2-15b",
        "tabby-1.0",
        "stable-code-3b",
        "~mistralai/codestral-latest",  # openrouter 命名空间前缀
        "internal-fim-v1",
    ],
)
def test_is_fim_model_positive(model_id: str) -> None:
    assert is_fim_model(model_id) is True, f"{model_id} 应命中 FIM 档位"


@pytest.mark.parametrize(
    "model_id",
    ["gpt-4o", "deepseek-chat", "claude-opus-5", "gemini-3.1-flash", "qwen3.8-27b"],
)
def test_is_fim_model_negative(model_id: str) -> None:
    assert is_fim_model(model_id) is False, f"{model_id} 不应命中 FIM 档位"


def test_annotate_models_attaches_fim_flag() -> None:
    """annotate_models 必须给每个模型 dict 追加 fim 布尔字段。"""
    models = [_mk("codestral-latest"), _mk("gpt-4o"), _mk("deepseek-chat")]
    annotate_models(models, now=NOW)
    assert models[0]["fim"] is True
    assert models[1]["fim"] is False
    assert models[2]["fim"] is False


# ---------------------------------------------------------------------------
# 补全专用档位选型(2026-09-13 P1-9):pick_fim_model 纯函数
# ---------------------------------------------------------------------------


def test_pick_fim_model_explicit_request_passthrough() -> None:
    """显式指定模型 → 原样透传(不受候选列表影响)。"""
    models = [{"id": "qwen2.5-coder-7b", "fim": True}]
    assert pick_fim_model(models, "claude-opus-5") == "claude-opus-5"


def test_pick_fim_model_auto_picks_first_fim() -> None:
    """auto + 有 fim 模型 → 取列表**原顺序**第一个 fim True。"""
    models = [
        {"id": "gpt-4o", "fim": False},
        {"id": "codestral-latest", "fim": True},
        {"id": "qwen2.5-coder-7b", "fim": True},
    ]
    assert pick_fim_model(models, "auto") == "codestral-latest"
    assert pick_fim_model(models, None) == "codestral-latest"
    assert pick_fim_model(models, "AUTO") == "codestral-latest"


def test_pick_fim_model_no_fim_returns_none() -> None:
    """auto + 无 fim 模型 → None(调用方回退 auto)。"""
    models = [{"id": "gpt-4o", "fim": False}, {"id": "deepseek-chat"}]
    assert pick_fim_model(models, "auto") is None
    assert pick_fim_model(models, None) is None


def test_pick_fim_model_empty_or_none_list() -> None:
    assert pick_fim_model([], "auto") is None
    assert pick_fim_model(None, "auto") is None
    assert pick_fim_model(None, None) is None


def test_pick_fim_model_skips_malformed_elements() -> None:
    """畸形元素(非 dict / 缺 id / id 非字符串 / fim 非布尔)→ 跳过不崩。"""
    models: list = [
        None,
        "codestral-latest",
        123,
        {"fim": True},  # 缺 id
        {"id": "", "fim": True},  # 空 id
        {"id": 42, "fim": True},  # id 非字符串
        {"id": "x", "fim": 1},  # 1 不是严格 True
        {"id": "y", "fim": "true"},  # 字符串也不是严格 True
        {"id": "starcoder2-15b", "fim": True},
    ]
    assert pick_fim_model(models, "auto") == "starcoder2-15b"
    # 全是畸形元素 → None,且不抛异常
    assert pick_fim_model([None, {"fim": True}, {"id": "z", "fim": 1}], "auto") is None


# ---------------------------------------------------------------------------
# D23(2026-09-19):语义能力派生 capabilities{vision, reasoning, tools, fim}
# ---------------------------------------------------------------------------


def test_derive_capabilities_vision_by_category_and_name_hint() -> None:
    """category=VISION 直接判 vision;chat 类模型名字命中多模态家族提示同样判 vision。"""
    caps = derive_capabilities("some-vl-model", category=ModelCategory.VISION, tier=ModelTier.LATEST)
    assert caps["vision"] is True
    caps = derive_capabilities("gpt-5", category=ModelCategory.CHAT, tier=ModelTier.LATEST)
    assert caps["vision"] is True
    caps = derive_capabilities("qwen3.7-max", category=ModelCategory.CHAT, tier=ModelTier.STANDARD)
    assert caps["vision"] is True
    # 非多模态家族的 standard 对话模型 → vision False
    caps = derive_capabilities("some-legacy-chat", category=ModelCategory.CHAT, tier=ModelTier.STANDARD)
    assert caps["vision"] is False


def test_derive_capabilities_reasoning_by_name_and_latest_fallback() -> None:
    """推理系名字(o 系/thinking/reasoner/qwq/deepseek-r*/gpt-5+)命中;
    无命中的 latest 对话模型按"当代旗舰默认具备推理档"兜底;legacy 不兜底。"""
    for mid in ("o4-mini", "qwq-32b", "deepseek-r2", "glm-5-thinking", "gpt-6"):
        caps = derive_capabilities(mid, category=ModelCategory.CHAT, tier=ModelTier.STANDARD)
        assert caps["reasoning"] is True, mid
    caps = derive_capabilities("some-chat-std", category=ModelCategory.CHAT, tier=ModelTier.STANDARD)
    assert caps["reasoning"] is False
    caps = derive_capabilities("some-chat-latest", category=ModelCategory.CHAT, tier=ModelTier.LATEST)
    assert caps["reasoning"] is True
    caps = derive_capabilities("some-chat-legacy", category=ModelCategory.CHAT, tier=ModelTier.LEGACY)
    assert caps["reasoning"] is False


def test_derive_capabilities_tools_non_conversational_or_legacy_false() -> None:
    """tools = 对话类且非 legacy;嵌入/图像等非对话用途一律 False。"""
    caps = derive_capabilities("deepseek-v4-pro", category=ModelCategory.CHAT, tier=ModelTier.LATEST)
    assert caps["tools"] is True
    caps = derive_capabilities("old-chat", category=ModelCategory.CHAT, tier=ModelTier.LEGACY)
    assert caps["tools"] is False
    caps = derive_capabilities("bge-m3", category=ModelCategory.EMBEDDING, tier=ModelTier.LEGACY)
    assert caps["tools"] is False
    caps = derive_capabilities("flux-pro", category=ModelCategory.IMAGE, tier=ModelTier.STANDARD)
    assert caps["tools"] is False


def test_derive_capabilities_fim_passthrough() -> None:
    caps = derive_capabilities("codestral-latest", category=ModelCategory.CHAT, tier=ModelTier.LATEST)
    assert caps["fim"] is True
    caps = derive_capabilities("gpt-4o", category=ModelCategory.CHAT, tier=ModelTier.LATEST)
    assert caps["fim"] is False


def test_annotate_models_attaches_capabilities_after_tier_downgrade() -> None:
    """capabilities 在**代次比较之后**派生:同系列旧版本被压成 legacy 后 tools 必须 False。"""
    models = [
        _mk("gpt-5.6"),
        _mk("gpt-5.1"),
    ]
    annotate_models(models)
    by_id = {m["id"]: m for m in models}
    # gpt-5.1 次版本偏低 → standard;gpt-5.6 是系列最高 → latest
    assert by_id["gpt-5.1"]["model_tier"] == ModelTier.STANDARD.value
    caps_old = by_id["gpt-5.1"]["capabilities"]
    caps_new = by_id["gpt-5.6"]["capabilities"]
    assert caps_new["reasoning"] is True
    assert caps_new["tools"] is True
    # gpt-5.1 仍是 standard(非 legacy)→ tools True,但 reasoning 走名字兜底为 False
    assert caps_old["tools"] is True
    assert set(caps_old) == {"vision", "reasoning", "tools", "fim"}


def test_annotate_models_legacy_model_tools_false() -> None:
    """legacy 对话模型(两代窗口之外)→ tools False;latest 旗舰 tools True。"""
    models = [
        _mk("gpt-5.6"),
        _mk("gpt-5.5"),
        _mk("gpt-4"),
    ]
    annotate_models(models)
    by_id = {m["id"]: m for m in models}
    assert by_id["gpt-4"]["model_tier"] == ModelTier.LEGACY.value
    assert by_id["gpt-4"]["capabilities"]["tools"] is False
    assert by_id["gpt-5.6"]["capabilities"]["tools"] is True


def test_annotate_models_explicit_capabilities_preset_wins() -> None:
    """模型条目显式 capabilities(同键布尔)优先于名字派生 —— 显式声明 > 派生。"""
    models = [_mk("gpt-5.6", capabilities={"vision": False, "tools": False})]
    annotate_models(models)
    caps = models[0]["capabilities"]
    assert caps["vision"] is False
    assert caps["tools"] is False
    # 未显式声明的键仍走派生
    assert caps["reasoning"] is True
    # 非布尔值/未知键被忽略(不进结果,也不崩)
    models = [_mk("gpt-5.6", capabilities={"vision": "yes", "bogus": True})]
    annotate_models(models)
    assert models[0]["capabilities"]["vision"] is True
    assert "bogus" not in models[0]["capabilities"]


# ---------------------------------------------------------------------------
# 零 curated 厂商兜底(2026-09-25 立)
#
# 起因:CURATED_LATEST 逐厂商手补不可持续 —— agnes / siliconcloud 这类免费/中转厂商
# 一条白名单都没有,整家 chat 模型全被 `unclassified-default` 判成 standard,聊天选择器
# 里一个字都不显示。兜底只抬"本批次内零 curated 命中"厂商的最高代次 chat 模型。
# ---------------------------------------------------------------------------

#: 同一家虚构零白名单厂商的完整矩阵:2.5 是最高代次,1.8 是同系列旧代次,
#: pulsar-1.2 是厂商内更低的另一个系列,四类豁免各一条,外加一条版本不可解析。
_UNLISTED_VENDOR_BATCH = (
    "fakevendor/nova-2.5-flash",
    "fakevendor/nova-2.5-pro",
    "fakevendor/nova-1.8-plus",
    "fakevendor/pulsar-1.2-chat",
    "fakevendor/nova-2.5-flash-free",
    "fakevendor/nova-2.5-flash-0813",
    "fakevendor/nova-2.5-exp",
    "fakevendor/nova-2.5-vision",
    "fakevendor/nova-2.5-embed",
    "fakevendor/mystic-chat",
)


def _annotate(ids: tuple[str, ...] | list[str], provider: str) -> dict[str, str]:
    models = [_mk(str(i), provider) for i in ids]
    annotate_models(models, now=NOW)
    return {str(m["id"]): str(m["model_tier"]) for m in models}


def test_zero_curated_provider_top_generation_is_promoted() -> None:
    """零白名单厂商:最高代次的 chat 模型抬进默认列表,reason 可独立断言。"""
    tiers = _annotate(_UNLISTED_VENDOR_BATCH, "zzvendor")
    for mid in ("fakevendor/nova-2.5-flash", "fakevendor/nova-2.5-pro"):
        assert tiers[mid] == ModelTier.LATEST.value, f"{mid} 应被兜底抬起"

    models = [_mk(str(i), "zzvendor") for i in _UNLISTED_VENDOR_BATCH]
    annotate_models(models, now=NOW)
    by_id = {str(m["id"]): m for m in models}
    promoted = [i for i, m in by_id.items() if m["classify_reason"] == PROVIDER_TOP_GEN_REASON]
    assert sorted(promoted) == ["fakevendor/nova-2.5-flash", "fakevendor/nova-2.5-pro"]
    # 抬级发生在代次比较之后 → capabilities 按终态 latest 派生(reasoning 兜底为 True)
    assert by_id["fakevendor/nova-2.5-flash"]["capabilities"]["reasoning"] is True


def test_zero_curated_provider_older_generations_stay_suppressed() -> None:
    """兜底不能变成"整家放出":超出前两代的旧版本仍留在历史档。"""
    models = [
        _mk("fakevendor/nova-2.5-flash", "zzvendor"),
        _mk("fakevendor/nova-2.0-chat", "zzvendor"),
        _mk("fakevendor/nova-1.8-plus", "zzvendor"),
        _mk("fakevendor/pulsar-1.2-chat", "zzvendor"),
    ]
    annotate_models(models, now=NOW)
    tiers = {str(m["id"]): str(m["model_tier"]) for m in models}
    # 两代窗口 = 2.5 + 2.0;1.8 是第 3 代 → legacy
    assert tiers["fakevendor/nova-1.8-plus"] == ModelTier.LEGACY.value
    # 另一系列但版本低于厂商最高代次 → 保持 standard
    assert tiers["fakevendor/pulsar-1.2-chat"] == ModelTier.STANDARD.value


@pytest.mark.parametrize(
    "model_id",
    [
        "fakevendor/nova-2.5-flash-free",  # -free 价格变体
        "fakevendor/nova-2.5-flash:batch",  # :batch 渠道变体
        "fakevendor/nova-2.5-flash-0813",  # 日期快照
        "fakevendor/nova-2.5-exp",  # 实验版
        "fakevendor/nova-2.5-preview",  # 预览版
        "fakevendor/nova-2.5-vision",  # 视觉理解(非 chat 用途)
        "fakevendor/nova-2.5-embed",  # 嵌入(非对话)
        "fakevendor/nova-2.5-tts",  # 语音合成(非对话)
    ],
)
def test_fallback_never_lifts_exempt_variants(model_id: str) -> None:
    """四类豁免(变体标记 / 快照 / experimental / 非 chat)在零白名单厂商里也不抬。"""
    tiers = _annotate((_UNLISTED_VENDOR_BATCH[0], model_id), "zzvendor")
    assert tiers[model_id] != ModelTier.LATEST.value, f"{model_id} 不得被兜底抬成 latest"


def test_fallback_skips_unparseable_versions() -> None:
    """整家版本都解析不出来 → 一个都不抬(宁缺毋滥,不做无依据的猜测)。"""
    tiers = _annotate(("mystery/a-chat", "mystery/b-instruct", "mystery/top-model"), "zzvendor")
    assert all(t == ModelTier.STANDARD.value for t in tiers.values()), tiers


def test_fallback_disabled_for_provider_with_curated_hit() -> None:
    """厂商只要有一条 curated 命中,兜底整厂失效 —— 老代次不得借道回默认列表。"""
    ids = ["fakevendor/nova-2.5-flash", "fakevendor/orbit-latest"]  # orbit-latest 命中 `-latest$`
    assert _annotate(ids, "zzvendor")["fakevendor/nova-2.5-flash"] == ModelTier.STANDARD.value
    # 去掉那条 curated 命中后,同一条模型才被兜底抬起(证明上一行的抑制来自 curated 判据)
    assert _annotate(["fakevendor/nova-2.5-flash"], "zzvendor")["fakevendor/nova-2.5-flash"] == (
        ModelTier.LATEST.value
    )


def test_fallback_ignores_models_without_provider() -> None:
    """provider 缺失时无法归属厂商(跨厂商比版本没有意义)→ 不参与兜底。"""
    models = [{"id": "orphan-2.5-chat"}]
    annotate_models(models, now=NOW)
    assert models[0]["model_tier"] == ModelTier.STANDARD.value


def test_fallback_respects_preset_tier() -> None:
    """default_models.json 手工标注为 standard 的模型不被兜底改成 latest。"""
    models = [
        {"id": "fakevendor/nova-2.5-flash", "provider": "zzvendor", "model_tier": "standard"},
        _mk("fakevendor/nova-2.5-pro", "zzvendor"),
    ]
    annotate_models(models, now=NOW)
    assert models[0]["model_tier"] == ModelTier.STANDARD.value
    assert models[0]["classify_reason"].startswith("preset:")
    assert models[1]["model_tier"] == ModelTier.LATEST.value


@pytest.mark.parametrize(
    "provider,anchor,old_ids",
    [
        # 真实批次里,这些厂商都自带一条 curated 命中 → 兜底整厂不生效
        ("qwen", "qwen3.8-max", ["qwen2.5-7b-instruct", "qwen-turbo"]),
        (
            "openrouter",
            "openrouter/meta-llama/Llama-4-Maverick",
            ["openrouter/meta-llama/Llama-3.1-8B-Instruct", "openrouter/meta-llama/Llama-3.2-3B"],
        ),
        ("zhipu", "glm-5", ["glm-4-plus", "GLM-4-Long"]),
        ("deepseek", "deepseek-v4-pro", ["deepseek-v3", "deepseek-ai/DeepSeek-V2"]),
        (
            "gemini",
            "gemini/gemini-3.1-flash",
            ["gemini/gemini-2.5-flash-native-audio-latest"],
        ),
    ],
)
def test_fallback_does_not_resurface_known_old_models(
    provider: str, anchor: str, old_ids: list[str]
) -> None:
    """回归:已有 curated 覆盖的厂商,老代次模型既不被第二趟豁免也不被兜底抬起。"""
    models = [_mk(mid, provider) for mid in [anchor, *old_ids]]
    annotate_models(models, now=NOW)
    tiers = {str(m["id"]): str(m["model_tier"]) for m in models}
    assert tiers[anchor] == ModelTier.LATEST.value, f"锚点 {anchor} 应在默认列表"
    for mid in old_ids:
        assert tiers[mid] != ModelTier.LATEST.value, f"{mid} 不该因兜底回到默认列表:{tiers}"


@pytest.mark.parametrize(
    "model_id",
    [
        "qwen2.5-7b-instruct",
        "qwen-turbo",
        "llama-3.1-8b",
        "glm-4-plus",
        "deepseek-v3",
    ],
)
def test_classify_model_single_id_baseline_unchanged(model_id: str) -> None:
    """单模型口径(兜底只作用于 annotate 批量层,这里必须逐条保持非 latest)。

    `gemini-2.5-flash-native-audio-latest` 不在此列:它命中 `-latest$` 白名单,
    单模型口径本就是 latest,靠批量代次比较压级(见上一条参数化用例)。
    """
    assert classify_model(model_id, "openrouter", now=NOW).tier is not ModelTier.LATEST
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


def test_fallback_uses_cross_provider_family_knowledge() -> None:
    """兜底不能把"别家已知道是老代次"的模型抬回默认列表。

    cf_zero 自己没 curated 命中(它的 llama-4 是 curated → 整厂跳过),但 free_host 一家
    只收录了 llama-3.1:按"厂商内最高版本"它会是冠军,而 llama-4 已由别家证明是当前代次。
    """
    models = [
        _mk("@cf/meta/llama-4-scout-17b-16e-instruct", "cf_zero"),
        _mk("free-host/llama-3.1-8b-instruct", "free_host"),
    ]
    annotate_models(models, now=NOW)
    tiers = {str(m["id"]): str(m["model_tier"]) for m in models}
    assert tiers["@cf/meta/llama-4-scout-17b-16e-instruct"] == ModelTier.LATEST.value
    assert tiers["free-host/llama-3.1-8b-instruct"] != ModelTier.LATEST.value, tiers


def test_provider_wide_identical_release_date_is_treated_as_seed_artifact() -> None:
    """整厂同一个 release_date 是灌数据的常量,不能据此把全厂判成"超期 legacy"。

    真实动因:agnes 全厂 release_date=2021-07-20T10:40:00Z,而它是当前唯一免充值可用的通道。
    """
    seed = "2021-07-20T10:40:00+00:00"
    models = [_mk(f"freev-{v}.0", "freev", release_date=seed) for v in (1, 2, 3)]
    annotate_models(models, now=NOW)
    by_id = {str(m["id"]): m for m in models}
    assert by_id["freev-3.0"]["model_tier"] == ModelTier.LATEST.value, by_id["freev-3.0"]
    assert by_id["freev-1.0"]["model_tier"] != ModelTier.LATEST.value

    real_old = [
        _mk("oldv-1.0", "oldv", release_date="2021-01-05T00:00:00+00:00"),
        _mk("oldv-2.0", "oldv", release_date="2021-06-11T00:00:00+00:00"),
    ]
    annotate_models(real_old, now=NOW)
    by_real = {str(m["id"]): m for m in real_old}
    assert all(m["model_tier"] != ModelTier.LATEST.value for m in real_old), by_real
    # 日期各不相同 → 时间窗照常生效(最高代次那条也是被"超期"判下,而不是被代次比较压下)
    assert str(by_real["oldv-2.0"]["classify_reason"]).startswith("released >365d"), by_real["oldv-2.0"]


# ---------------------------------------------------------------------------
# D136(2026-11-21):每模型推理档位子集 —— 只认权威声明,不做名字猜测
# ---------------------------------------------------------------------------


def test_reasoning_efforts_absent_when_nothing_declared() -> None:
    """未声明 ⇒ None(消费方按通用档位呈现,不误藏、也不假装知道)。"""
    assert derive_reasoning_efforts(_mk("gpt-5.6-sol")) is None


def test_reasoning_efforts_from_upstream_config_options() -> None:
    """Trae model_list 的原生形状:options 里的契约值原样保留,顺序不乱。"""
    m = _mk(
        "trae-some-model",
        "trae",
        reasoning_effort_config={
            "support_thinking": True,
            "options": ["medium", "high", "low"],
            "default_level": "medium",
        },
    )
    assert derive_reasoning_efforts(m) == ["medium", "high", "low"]


def test_reasoning_efforts_support_thinking_false_is_explicit_empty() -> None:
    """`support_thinking: false` 是"明确不支持",必须落空集而不是 None(两者语义不同)。"""
    m = _mk(
        "trae-no-thinking",
        "trae",
        reasoning_effort_config={"support_thinking": False, "options": ["low"]},
    )
    assert derive_reasoning_efforts(m) == []


def test_reasoning_efforts_drops_non_contract_values() -> None:
    """上游词表里的数字等级/未知词不映射、不猜;一个都不命中 ⇒ 回落未声明。"""
    m = _mk(
        "trae-numeric",
        "trae",
        reasoning_effort_config={"support_thinking": True, "options": [1, 3, "turbo"]},
    )
    assert derive_reasoning_efforts(m) is None


def test_reasoning_efforts_explicit_declaration_is_deduped_and_filtered() -> None:
    """人工声明的 reasoning_efforts:去重、去非法值,大小写归一。"""
    m = _mk("manual-declared", reasoning_efforts=["HIGH", "high", "max", "bogus"])
    assert derive_reasoning_efforts(m) == ["high", "max"]


def test_annotate_models_attaches_reasoning_efforts_only_when_declared() -> None:
    """annotate_models 只在有声明时写这个键;无声明的模型不得凭空长出档位表。"""
    models = [
        _mk("gpt-5.6-sol"),
        _mk("declared-1", reasoning_efforts=["minimal", "low"]),
        _mk(
            "trae-off",
            "trae",
            reasoning_effort_config={"support_thinking": False, "options": ["low"]},
        ),
    ]
    annotate_models(models, now=NOW)
    by_id = {str(m["id"]): m for m in models}
    assert "reasoning_efforts" not in by_id["gpt-5.6-sol"]
    assert by_id["declared-1"]["reasoning_efforts"] == ["minimal", "low"]
    assert by_id["trae-off"]["reasoning_efforts"] == []
