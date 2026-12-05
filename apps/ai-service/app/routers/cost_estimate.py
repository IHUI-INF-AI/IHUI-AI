# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。


"""
成本预检 API(P3 #43 成本协商代理,2026-09-16 立)。

对齐竞品全部只有事后账单的代差能力:chat 流**开始前**按消息历史估算本次消耗,
前端据此渲染协商条(用户偏好开关控制)与流内「实际 vs 预估」对比。

估算法(2026-12-05 校准):
- tokensIn = BASE_PROMPT_TOKENS + sum(每条消息字符数) / 3
  BASE_PROMPT_TOKENS 覆盖系统提示、工具清单与会话框架的固定开销,默认 1400,
  可用 IHUI_COST_ESTIMATE_BASE_TOKENS 覆盖。
- tokensOut 不再用固定比例硬估:按当前模型近 30 天真实落库用量取 P75 完成 token
  (至少 8 个样本),与「输入 × P75 输出/输入比」取较大值;无样本时回退到调用方
  指定比例(默认 0.05)。样本按模型缓存 60 秒,失败 5 秒后允许重试,不把一次
  数据库抖动钉死成长期错误估计。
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
    """按模型读取近 30 天真实完成 token 的 P75;读不到返回 None(不抛)。"""
    now = time.monotonic()
    cached = _output_stats_cache.get(model)
    if cached is not None and cached[0] > now:
        return cached[1]

    stats: dict[str, Any] | None = None
    try:
        pool = await get_shared_pool()
        row = await asyncio.wait_for(
            pool.fetchrow(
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
                )
                SELECT
                    count(*)::int AS samples,
                    percentile_cont(0.75) WITHIN GROUP (ORDER BY completion)::int
                        AS p75_output,
                    percentile_cont(
                        0.75
                    ) WITHIN GROUP (ORDER BY completion::numeric / prompt)::float
                        AS p75_ratio
                FROM samples
                """,
                model,
            ),
            timeout=_OUTPUT_STATS_QUERY_TIMEOUT_S,
        )
        if row is not None and int(row["samples"] or 0) >= _OUTPUT_STATS_MIN_SAMPLES:
            p75_output = max(1, int(row["p75_output"] or 0))
            p75_ratio = max(0.0, float(row["p75_ratio"] or 0.0))
            stats = {
                "samples": int(row["samples"]),
                "p75Output": p75_output,
                "p75Ratio": p75_ratio,
            }
    except TimeoutError:
        logger.warning("cost-estimate: 读取模型 %s 近期用量超时,回退固定比例", model)
    except Exception as exc:  # noqa: BLE001 - 预检不得因用量统计失败而阻塞聊天
        logger.warning("cost-estimate: 读取模型 %s 近期用量失败: %s", model, exc)

    ttl = _OUTPUT_STATS_TTL_S if stats is not None else _OUTPUT_STATS_FAIL_TTL_S
    _output_stats_cache[model] = (now + ttl, stats)
    return stats


def _estimate_output_tokens(
    tokens_in: int, fallback_ratio: float, stats: dict[str, Any] | None
) -> int:
    """输出 token:有真实样本时用 P75,并保证不低过回退比例。"""
    fallback = max(1, math.ceil(tokens_in * fallback_ratio))
    if not stats:
        return min(fallback, _OUTPUT_TOKENS_CAP)
    observed = max(
        int(stats["p75Output"]),
        math.ceil(tokens_in * min(float(stats["p75Ratio"]), 1.0)),
    )
    return min(max(fallback, observed), _OUTPUT_TOKENS_CAP)


@router.post("/chat/cost-estimate")
async def chat_cost_estimate(req: CostEstimateRequest) -> dict[str, Any]:
    total_chars = sum(len(m.content or "") for m in req.messages)
    tokens_in = BASE_PROMPT_TOKENS + estimate_tokens(total_chars)
    stats = await _recent_output_stats(req.model)
    tokens_out = _estimate_output_tokens(tokens_in, req.outputRatio, stats)
    est = estimate_cost_usd(req.model, tokens_in, tokens_out)
    data = {
        "model": req.model,
        "estimatedTokensIn": tokens_in,
        "estimatedTokensOut": tokens_out,
        # USD 金额(round 6 位,与计价服务口径一致);前端如需 CNY 自行按汇率展示
        "estimatedCostUsd": est["cost_usd"],
        # False = 未命中模型级价目,仅厂商兜底/全局默认价,数字仅供参考
        "priced": not est["estimated"],
        # 预检来源与样本量:recent_p75=近 30 天真实用量 P75;base_ratio=固定比例回退
        "estimateSource": "recent_p75" if stats else "base_ratio",
        "estimateSamples": int(stats["samples"]) if stats else 0,
    }
    return {"code": 0, "message": "ok", "data": data}
