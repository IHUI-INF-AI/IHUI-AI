# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。


"""
成本预检 API(P3 #43 成本协商代理,2026-09-16 立)。

对齐竞品全部只有事后账单的代差能力:chat 流**开始前**按消息历史估算本次消耗,
前端据此渲染协商条(用户偏好开关控制)与流内「实际 vs 预估」对比。

估算法(2026-12-05 二次校准):
- tokensIn = BASE_PROMPT_TOKENS + sum(每条消息字符数) / 3
  BASE_PROMPT_TOKENS 覆盖系统提示、工具清单与会话框架的固定开销,默认 1400,
  可用 IHUI_COST_ESTIMATE_BASE_TOKENS 覆盖。
- tokensOut 不再用全局 P75 比例硬乘输入:先按输入 token 分桶(每 1024 一档,最多 8 档),
  桶内样本 ≥8 时取该桶 P50/P90 完成 token;P90 上界再以 1.5×P75 封顶,避免单条超长
  回答把区间拉爆。样本不足才回落到全局 P50/P90,并用封顶后的输出/输入比兜底长上下文。
- 对外同时返回 P50 下界与 P90(1.5×P75 封顶)上界:前端展示区间,阻塞协商仍按上界判断,
  既不吓人也不拿低估值放松预算闸门。
- 费用走 core.model_pricing.estimate_cost_usd(既有口径:运行时覆盖 > 模型前缀
  > 厂商兜底 > 全局默认;priced=False 表示未命中模型级价目,仅兜底价参考)
"""

from __future__ import annotations

import asyncio
import logging
import math
import os
import time
from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

from ..core.db_pool import get_shared_pool
from ..core.model_pricing import estimate_cost_usd

router = APIRouter()
logger = logging.getLogger(__name__)

BASE_PROMPT_TOKENS = max(
    0, int(os.getenv("IHUI_COST_ESTIMATE_BASE_TOKENS", "1400") or 1400)
)
_OUTPUT_STATS_TTL_S = 60.0
_OUTPUT_STATS_FAIL_TTL_S = 5.0
_OUTPUT_STATS_MIN_SAMPLES = 8
_OUTPUT_STATS_QUERY_TIMEOUT_S = 2.0
_OUTPUT_TOKENS_CAP = 8192
# 输入分桶:每 1024 tokens 一档,0~8192 共 8 档;>8192 落第 9 档,用全局分位+封顶比例。
_OUTPUT_BUCKET_WIDTH = 1024
_OUTPUT_BUCKET_COUNT = 8
# 上界取 P90,再用 1.5×P75 封顶:P75 只是统计上界不是硬顶,v23 实际 2,057 曾超 P75 1,821。
_OUTPUT_HIGH_CAP_MULTIPLIER = 1.5
# 长上下文无桶样本时才用比例,且必须封顶。旧值 0.397 乘 1.4k 输入会把短回答抬到 575。
_OUTPUT_RATIO_CAP = 0.25

# model -> (expires_at_monotonic, stats | None)
_output_stats_cache: dict[str, tuple[float, dict[str, Any] | None]] = {}


class CostEstimateMessage(BaseModel):
    role: str = Field(default="user")
    content: str = Field(default="")


class CostEstimateRequest(BaseModel):
    model: str = Field(min_length=1)
    messages: list[CostEstimateMessage] = Field(min_length=1)
    # 无近期样本时的输出/输入 token 回退比(允许调用方覆盖,默认 0.05)
    outputRatio: float = Field(default=0.05, gt=0)


def estimate_tokens(chars: int) -> int:
    """字符数 → token 近似(中文为主场景:约 3 字符/token,向上取整)。"""
    if chars <= 0:
        return 0
    return math.ceil(chars / 3)


async def _recent_output_stats(model: str) -> dict[str, Any] | None:
    """按模型读取近 30 天真实完成 token 的全局/输入分桶 P50/P75;读不到返回 None。"""
    now = time.monotonic()
    cached = _output_stats_cache.get(model)
    if cached is not None and cached[0] > now:
        return cached[1]

    stats: dict[str, Any] | None = None
    try:
        pool = await get_shared_pool()
        rows = await asyncio.wait_for(
            pool.fetch(
                """
                WITH samples AS (
                    SELECT
                        (metadata->'usageDetail'->>'completionTokens')::int AS completion,
                        NULLIF((metadata->'usageDetail'->>'promptTokens')::int, 0) AS prompt
                    FROM chat_messages
                    WHERE role = 'assistant'
                      AND created_at > now() - interval '30 days'
                      AND metadata->'usageDetail'->>'model' = $1
                      AND metadata->'usageDetail'->>'completionTokens' ~ '^[0-9]+$'
                ),
                bucketed AS (
                    SELECT
                        completion,
                        prompt,
                        width_bucket(prompt, 0, $2::int, $3::int) AS bucket
                    FROM samples
                )
                SELECT
                    bucket,
                    count(*)::int AS samples,
                    percentile_cont(0.5) WITHIN GROUP (ORDER BY completion)::int
                        AS p50_output,
                    percentile_cont(0.75) WITHIN GROUP (ORDER BY completion)::int
                        AS p75_output,
                    percentile_cont(0.9) WITHIN GROUP (ORDER BY completion)::int
                        AS p90_output,
                    percentile_cont(
                        0.75
                    ) WITHIN GROUP (ORDER BY completion::numeric / prompt)::float
                        AS p75_ratio,
                    percentile_cont(
                        0.9
                    ) WITHIN GROUP (ORDER BY completion::numeric / prompt)::float
                        AS p90_ratio
                FROM bucketed
                GROUP BY ROLLUP (bucket)
                ORDER BY bucket NULLS LAST
                """,
                model,
                _OUTPUT_BUCKET_WIDTH * (_OUTPUT_BUCKET_COUNT + 1),
                _OUTPUT_BUCKET_COUNT,
            ),
            timeout=_OUTPUT_STATS_QUERY_TIMEOUT_S,
        )
        total_row = next((r for r in rows if r["bucket"] is None), None)
        if total_row is not None and int(total_row["samples"] or 0) >= _OUTPUT_STATS_MIN_SAMPLES:
            buckets: dict[str, dict[str, int]] = {}
            for row in rows:
                if row["bucket"] is None:
                    continue
                bucket_samples = int(row["samples"] or 0)
                if bucket_samples < _OUTPUT_STATS_MIN_SAMPLES:
                    continue
                buckets[str(int(row["bucket"]))] = {
                    "samples": bucket_samples,
                    "p50Output": max(1, int(row["p50_output"] or 0)),
                    "p75Output": max(1, int(row["p75_output"] or 0)),
                    "p90Output": max(1, int(row["p90_output"] or 0)),
                }
            stats = {
                "samples": int(total_row["samples"]),
                "p50Output": max(1, int(total_row["p50_output"] or 0)),
                "p75Output": max(1, int(total_row["p75_output"] or 0)),
                "p90Output": max(1, int(total_row["p90_output"] or 0)),
                "p75Ratio": max(0.0, float(total_row["p75_ratio"] or 0.0)),
                "p90Ratio": max(0.0, float(total_row["p90_ratio"] or 0.0)),
                "buckets": buckets,
            }
    except TimeoutError:
        logger.warning("cost-estimate: 读取模型 %s 近期用量超时,回退固定比例", model)
    except Exception as exc:  # noqa: BLE001 - 预检不得因用量统计失败而阻塞聊天
        logger.warning("cost-estimate: 读取模型 %s 近期用量失败: %s", model, exc)

    ttl = _OUTPUT_STATS_TTL_S if stats is not None else _OUTPUT_STATS_FAIL_TTL_S
    _output_stats_cache[model] = (now + ttl, stats)
    return stats


def _input_bucket(tokens_in: int) -> int:
    """输入 token → 分桶号(1 起);超过 8 档统一落第 9 档。"""
    bucket = (max(1, tokens_in) - 1) // _OUTPUT_BUCKET_WIDTH + 1
    return min(bucket, _OUTPUT_BUCKET_COUNT + 1)


def _estimate_output_tokens_range(
    tokens_in: int, fallback_ratio: float, stats: dict[str, Any] | None
) -> tuple[int, int, str]:
    """输出 token 区间(P50 下界, P90 上界且不超过 1.5×P75)与来源标签。

    桶内样本足够时只用该桶绝对完成 token,不再乘全局比例——短回答被长回答的
    输出/输入比拖高,正是旧预检 1,984 对实际 1,583 的根因。P75 只是统计上界
    不是硬顶,v23 实际 2,057 曾超过 P75 上界 1,821,因此上界改用 P90;
    再用 1.5×P75 封顶,防止极端长回答把区间拉爆。
    """
    fallback = max(1, math.ceil(tokens_in * fallback_ratio))
    if not stats:
        high = min(fallback, _OUTPUT_TOKENS_CAP)
        return high, high, "base_ratio"

    bucket_key = str(_input_bucket(tokens_in))
    bucket_stats = stats.get("buckets", {}).get(bucket_key)
    if bucket_stats:
        low = max(fallback, int(bucket_stats["p50Output"]))
        p75 = max(low, int(bucket_stats["p75Output"]))
        p90 = max(low, int(bucket_stats["p90Output"]))
        high = min(p90, max(p75, math.ceil(p75 * _OUTPUT_HIGH_CAP_MULTIPLIER)))
        source = f"bucket_p50_p90:{bucket_key}"
    else:
        low = max(fallback, int(stats["p50Output"]))
        p75 = max(low, int(stats["p75Output"]))
        p90 = max(low, int(stats["p90Output"]))
        ratio_high = math.ceil(
            tokens_in * min(float(stats["p90Ratio"]), _OUTPUT_RATIO_CAP)
        )
        high = min(
            max(p90, ratio_high),
            max(p75, math.ceil(p75 * _OUTPUT_HIGH_CAP_MULTIPLIER)),
        )
        source = "global_p50_p90_ratio"

    return min(low, _OUTPUT_TOKENS_CAP), min(high, _OUTPUT_TOKENS_CAP), source


def _estimate_output_tokens(
    tokens_in: int, fallback_ratio: float, stats: dict[str, Any] | None
) -> int:
    """兼容旧调用:只返回 P90(1.5×P75 封顶)上界(协商/预算侧继续用保守值)。"""
    return _estimate_output_tokens_range(tokens_in, fallback_ratio, stats)[1]



@router.post("/chat/cost-estimate")
async def chat_cost_estimate(req: CostEstimateRequest) -> dict[str, Any]:
    total_chars = sum(len(m.content or "") for m in req.messages)
    tokens_in = BASE_PROMPT_TOKENS + estimate_tokens(total_chars)
    stats = await _recent_output_stats(req.model)
    tokens_out_low, tokens_out_high, source = _estimate_output_tokens_range(
        tokens_in, req.outputRatio, stats
    )
    est_low = estimate_cost_usd(req.model, tokens_in, tokens_out_low)
    est = estimate_cost_usd(req.model, tokens_in, tokens_out_high)
    data = {
        "model": req.model,
        "estimatedTokensIn": tokens_in,
        # 兼容旧客户端:estimatedTokensOut / estimatedCostUsd 仍是 P90(1.5×P75 封顶)保守上界
        "estimatedTokensOut": tokens_out_high,
        "estimatedTokensOutLow": tokens_out_low,
        "estimatedTokensOutHigh": tokens_out_high,
        "estimatedTokensLow": tokens_in + tokens_out_low,
        "estimatedTokensHigh": tokens_in + tokens_out_high,
        # USD 金额(round 6 位,与计价服务口径一致);前端如需 CNY 自行按汇率展示
        "estimatedCostUsd": est["cost_usd"],
        "estimatedCostUsdLow": est_low["cost_usd"],
        "estimatedCostUsdHigh": est["cost_usd"],
        # False = 未命中模型级价目,仅厂商兜底/全局默认价,数字仅供参考
        "priced": not est["estimated"],
        # 预检来源与样本量:bucket_p50_p90=输入桶内真实分位;global_* = 全局分位兜底
        "estimateSource": source if stats else "base_ratio",
        "estimateSamples": int(stats["samples"]) if stats else 0,
        "estimateBucket": _input_bucket(tokens_in),
    }
    return {"code": 0, "message": "ok", "data": data}

