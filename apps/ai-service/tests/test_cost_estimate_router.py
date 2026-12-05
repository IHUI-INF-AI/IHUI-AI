# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

"""成本预检区间口径测试(2026-12-05 二次校准)。

锁住三件事:
- 短输入优先用输入桶内 P50/P90,不再被全局输出/输入比抬到 500+;
- 桶样本不足才回落全局分位,且比例必须封顶;
- API 同时返回 P50 下界与 P90(1.5×P75 封顶)上界,协商继续用上界。
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.model_pricing import estimate_cost_usd, resolve_model_pricing_per_1m
from app.routers import cost_estimate as ce


def _stats() -> dict:
    return {
        "samples": 26,
        "p50Output": 134,
        "p75Output": 368,
        "p90Output": 520,
        "p75Ratio": 0.397,
        "p90Ratio": 0.397,
        "buckets": {
            "2": {
                "samples": 22,
                "p50Output": 134,
                "p75Output": 407,
                "p90Output": 610,
            },
        },
    }


def test_bucket_range_ignores_global_ratio() -> None:
    low, high, source = ce._estimate_output_tokens_range(1447, 0.05, _stats())

    assert (low, high) == (134, 610)
    assert source == "bucket_p50_p90:2"


def test_missing_bucket_falls_back_with_capped_ratio() -> None:
    stats = _stats()
    stats["buckets"] = {}

    low, high, source = ce._estimate_output_tokens_range(1447, 0.05, stats)

    assert (low, high) == (134, 520)
    # 旧口径 0.397 × 1447 = 575,新口径比例封顶 0.25 后不再压过绝对 P90
    assert high < 575
    assert source == "global_p50_p90_ratio"


def test_p90_cap_covers_v23_actual() -> None:
    """真实分位下,1.5×P75 封顶后的上界必须覆盖 v23 的 2,057 tokens。"""
    stats = {
        "samples": 30,
        "p50Output": 148,
        "p75Output": 412,
        "p90Output": 639,
        "p75Ratio": 0.397,
        "p90Ratio": 0.397,
        "buckets": {
            "2": {
                "samples": 26,
                "p50Output": 148,
                "p75Output": 447,
                "p90Output": 722,
            },
        },
    }

    low, high, source = ce._estimate_output_tokens_range(1439, 0.05, stats)

    assert (low, high) == (148, 671)
    assert source == "bucket_p50_p90:2"
    assert 1439 + high >= 2057


def test_no_samples_keeps_point_fallback() -> None:
    low, high, source = ce._estimate_output_tokens_range(1000, 0.05, None)

    assert (low, high) == (50, 50)
    assert source == "base_ratio"


def test_glm_5_3_uses_real_price_not_fallback() -> None:
    """预检不能再把 glm-5.3 当未知模型走 $1/$3 兜底价。"""
    est = estimate_cost_usd("glm-5.3", 1500, 500)
    assert est["estimated"] is False
    assert est["cost_usd"] == 0.000585
    assert resolve_model_pricing_per_1m("glm-5.3") == {"input": 0.18, "output": 0.63}
    # Flash 变体必须先命中自己的价目,不能被裸 glm-5.3 前缀抬价
    assert resolve_model_pricing_per_1m("glm-5.3-flash") == {"input": 0.36, "output": 1.13}
    assert resolve_model_pricing_per_1m("glm-5.3-flashx") == {"input": 0.04, "output": 0.13}


def test_endpoint_returns_low_and_high(monkeypatch) -> None:
    async def fake_stats(_model: str) -> dict:
        return _stats()

    monkeypatch.setattr(ce, "_recent_output_stats", fake_stats)
    monkeypatch.setattr(
        ce,
        "estimate_cost_usd",
        lambda _model, tokens_in, tokens_out: {
            "cost_usd": round((tokens_in + tokens_out) / 1_000_000, 6),
            "estimated": False,
        },
    )

    app = FastAPI()
    app.include_router(ce.router, prefix="/api")
    resp = TestClient(app).post(
        "/api/chat/cost-estimate",
        json={
            "model": "glm-5.3",
            "messages": [{"role": "user", "content": "x" * 300}],
        },
    )

    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["estimatedTokensIn"] == 1500
    assert data["estimatedTokensOutLow"] == 134
    assert data["estimatedTokensOut"] == 610
    assert data["estimatedTokensLow"] == 1634
    assert data["estimatedTokensHigh"] == 2110
    assert data["estimatedCostUsdLow"] < data["estimatedCostUsd"]
    assert data["estimateSource"] == "bucket_p50_p90:2"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
