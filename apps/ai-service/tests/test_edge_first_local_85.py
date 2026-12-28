# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""票85② 边缘优先候选组装的判定级用例(纯函数,零网络零环境)。

唯一要紧的判据:**开关关闭时行为与 2026-08-06 版逐字一致**(云部署零回归),
开关开启时「探针实证可用」的本地模型排候选最前(tier 升序)—— 顺序偏好,
不扩池、不改分桶。
"""

from __future__ import annotations

from app.core.llm_gateway import _assemble_auto_candidates, _is_auto_route_excluded


def _m(mid: str) -> dict:
    return {"id": mid}


DEFAULT_CHAIN = ["stepfun/step-3.7-flash"]

AVAILABLE = [
    _m("stepfun/step-3.7-flash"),      # cheap tier 3
    _m("@cf/zai-org/glm-4.7-flash"),   # free
    _m("ollama/llama-3.3-70b"),        # local tier 3
    _m("ollama/llama-3.1-8b"),         # local tier 1
    _m("deepseek/deepseek-chat"),      # cheap tier 3
    _m("claude-sonnet-x"),             # premium tier 10
    _m("gpt-4o"),                      # _AUTO_ROUTE_EXCLUDED
]


def test_edge_off_is_byte_compatible_with_legacy_order():
    plan = _assemble_auto_candidates(
        AVAILABLE, edge_first_local=False, default_chain=DEFAULT_CHAIN
    )
    # 旧版顺序:default 链 > free > cheap(tier 升序取 5)> premium 兜底;本地不出现
    assert plan.local_pool == []
    assert plan.candidates[0] == "stepfun/step-3.7-flash"
    assert "@cf/zai-org/glm-4.7-flash" in plan.candidates
    assert "gpt-4o" not in plan.candidates  # EXCLUDED 桶前剔除
    assert plan.candidates[-1] == "claude-sonnet-x"  # premium min-tier 兜底
    # 去重保序:default 链成员(stepfun)不再重复出现
    assert plan.candidates.count("stepfun/step-3.7-flash") == 1


def test_edge_on_puts_verified_local_first_sorted_by_tier():
    plan = _assemble_auto_candidates(
        AVAILABLE, edge_first_local=True, default_chain=DEFAULT_CHAIN
    )
    assert plan.local_pool == ["ollama/llama-3.1-8b", "ollama/llama-3.3-70b"]  # tier 1 → 3
    assert plan.candidates[:2] == plan.local_pool
    # 本地之后接默认链,其后既有次序不变
    assert plan.candidates[2] == "stepfun/step-3.7-flash"
    assert plan.candidates[-1] == "claude-sonnet-x"


def test_edge_on_without_local_keeps_legacy_head():
    no_local = [m for m in AVAILABLE if not m["id"].startswith("ollama/")]
    plan = _assemble_auto_candidates(
        no_local, edge_first_local=True, default_chain=DEFAULT_CHAIN
    )
    assert plan.local_pool == []
    assert plan.candidates[0] == "stepfun/step-3.7-flash"  # 默认链顶,无本地可排


def test_premium_top_and_relaxed_pool_shapes():
    plan = _assemble_auto_candidates(
        AVAILABLE, edge_first_local=True, default_chain=DEFAULT_CHAIN
    )
    assert plan.premium_top == "claude-sonnet-x"
    # 放宽池:本地实证 + free + cheap 前 3,去重保序(边缘实例的云池常不可用,本地保留)
    assert plan.relaxed[:2] == plan.local_pool
    assert "@cf/zai-org/glm-4.7-flash" in plan.relaxed
    assert "claude-sonnet-x" not in plan.relaxed  # premium 不进放宽池(旧版同)


def test_empty_available_yields_empty_plan():
    plan = _assemble_auto_candidates([], edge_first_local=True, default_chain=DEFAULT_CHAIN)
    assert plan.candidates == DEFAULT_CHAIN
    assert plan.local_pool == [] and plan.premium_top == "" and plan.relaxed == []


def test_openrouter_free_models_never_enter_auto_candidates():
    """OpenRouter `:free` 共享每日 1000 次额度(已实测耗尽),不能进 auto。

    即便它出现在 available 或 default_chain 里,也必须被统一剔除;
    显式手动选择不受影响(由 FallbackRouter 兜底)。
    """
    free_models = [
        "openrouter/nemotron-3.5-lightning:free",
        "openrouter/liquid/lfm-3-1.7b:free",
        "openrouter/nvidia/nemotron-3.5-super-vl:free",
    ]
    plan = _assemble_auto_candidates(
        [_m(mid) for mid in free_models] + [_m("agnes/agnes-2.5-flash")],
        edge_first_local=False,
        default_chain=free_models + ["agnes/agnes-2.5-flash"],
    )
    assert all(_is_auto_route_excluded(mid) for mid in free_models)
    assert all(mid not in plan.candidates for mid in free_models)
    assert all(mid not in plan.relaxed for mid in free_models)
    assert plan.candidates[0] == "agnes/agnes-2.5-flash"
    assert _is_auto_route_excluded("openrouter/free")


def test_default_model_chain_never_falls_into_retired_or_openrouter_free():
    from app.core.llm_gateway import _auto_fallback_model, _default_model_chain

    chain = _default_model_chain()
    assert chain
    assert all(not m.startswith("stepfun/") for m in chain)
    assert all(not _is_auto_route_excluded(m) for m in chain)
    assert not _auto_fallback_model().startswith(("stepfun/", "openrouter/"))


def test_openrouter_free_quota_probe_filters_only_free_tier():
    import asyncio
    import time

    from app.services.model_availability import ModelAvailabilityService

    class _Resp:
        status_code = 200

        def json(self):
            return {
                "data": {
                    "free_model_daily_requests": {
                        "used": 1025,
                        "limit": 1000,
                        "remaining": 0,
                    }
                }
            }

    class _Client:
        async def get(self, url, headers=None):
            return _Resp()

    svc = ModelAvailabilityService()
    asyncio.run(svc._probe_openrouter_free_quota(_Client(), "test-key"))
    assert svc.is_openrouter_free_quota_exhausted() is True
    assert svc.is_model_available("openrouter/liquid/lfm-3-1.7b:free") is False
    # 探测结论跨过 UTC 零点后自动失效,不会把恢复后的免费档永久藏起来
    svc._openrouter_free_quota["reset_at"] = time.time() - 1
    assert svc.is_openrouter_free_quota_exhausted() is False
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
