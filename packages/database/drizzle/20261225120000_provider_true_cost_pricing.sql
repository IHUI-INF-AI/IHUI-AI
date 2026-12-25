-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- 2026-12-25 模型倍率校正（真实采购成本 → 对客售价，输入/输出分项）
--
-- 用户确认口径：x 是「对客售价倍率」，1x = 1 智汇值/千 token = 10 元/百万 token，
-- 0.01x = 0.1 元/百万 token；x 不是上游积分倍率，也不能把同一逻辑模型跨渠道取最高。
-- 本迁移只修三类被错误口径污染的渠道，且全部可重复执行（按 pricingRule 幂等）：
--   1) WorkBuddy：points_multiplier 原存上游 credits。真实成本 = credits × 0.25 分/积分
--      （5 元 / 2000 积分）；售价 = 成本 × 3（输入/输出同价，按 token 总量扣积分）。
--   2) Trae：1 积分 = 0.025 元 = 2.5 分（25 元 / 1000 积分）。此前误用 0.25 分/积分低估 10 倍，
--      且 points_multiplier 曾被官方价×3 回填成 27x/28x/108x。现按实测积分单价
--      （2026-11 公开实测：未命中输入/输出 积分/百万 token）换算真实成本，售价 = 成本 × 3；
--      未实测模型暂用官方参考成本列（分/千 token）× 3，并标注 pricingRule 供人工复核。
--   3) SwiftAPI 各折扣分组：成本列此前直接复制官方原价，未乘分组折扣。现按分组真实折扣
--      乘官方成本后再 × 3，输入/输出分开；并清掉历史跨渠道统一写入的 pointsMultiplierLocked。
--      - swiftapi（国模自营主力池）0.1x
--      - swiftapi_claude（Claude 福利分组）0.05x
--      - swiftapi_foreign（外模按量分组）0.3x
--      - swiftapi_gpt（GPT 福利分组）暂按 0.1x，待站点公开倍率核实后由后续迁移修正
--   swiftapi_image 按张计费，不在本迁移范围。
-- 所有 token 售价真源统一为 ai_model_config_models.input_price_per_1k / output_price_per_1k，
-- points_multiplier 仅作兼容投影 = max(输入, 输出) 售价倍率（最低 0.01 保留两位）。

-- ── 1) WorkBuddy：积分成本 × 3 ─────────────────────────────────────────────
WITH src AS (
  SELECT
    m.id,
    m.points_multiplier::numeric AS credits
  FROM ai_model_config_models m
  JOIN ai_model_config c ON c.id = m.config_id
  WHERE c.owner_uuid IS NULL
    AND c.provider_code = 'workbuddy'
    AND c.enabled = true
    AND m.enabled = true
    AND m.is_relay_public = true
    AND (m.metadata->>'billingMode' IS NULL OR m.metadata->>'billingMode' = 'token')
    AND COALESCE(m.metadata->>'pricingRule', '') <> 'workbuddy-credits-x3-v1'
    AND m.points_multiplier > 0
)
UPDATE ai_model_config_models m
SET cost_input_price_per_1k = ROUND(src.credits * 0.25, 6),
    cost_output_price_per_1k = ROUND(src.credits * 0.25, 6),
    input_price_per_1k = ROUND(src.credits * 0.25 * 3, 6),
    output_price_per_1k = ROUND(src.credits * 0.25 * 3, 6),
    points_multiplier = GREATEST(0.01, ROUND(src.credits * 0.25 * 3, 2)),
    metadata = (COALESCE(m.metadata, '{}'::jsonb) - 'pointsMultiplierLocked' - 'priceSource')
      || jsonb_build_object(
        'pricingRule', 'workbuddy-credits-x3-v1',
        'upstreamCreditRate', src.credits,
        'upstreamCreditUnit', 'credits/千 token（总量）',
        'creditCostCents', 0.25,
        'pricingBasis', '真实积分采购价 0.25 分/积分 × 3 倍成本'
      ),
    updated_at = now()
FROM src
WHERE m.id = src.id;

-- ── 2) Trae：实测积分单价 / 官方成本 × 3 ──────────────────────────────────
WITH measured(model_id, in_credit_per_1k, out_credit_per_1k) AS (
  VALUES
    ('kimi-k3', 0.8::numeric, 4.0::numeric),
    ('kimi-k3.1-pro', 0.52::numeric, 2.72::numeric),
    ('qwen3.8-flash', 0.032::numeric, 0.108::numeric),
    ('deepseek-v4-pro-official', 0.46::numeric, 1.381::numeric),
    ('qwen3.8-max', 0.48::numeric, 1.44::numeric)
),
calc AS (
  SELECT
    m.id,
    m.model_id,
    COALESCE(measured.in_credit_per_1k * 2.5, m.cost_input_price_per_1k, m.input_price_per_1k / 3) AS cost_in,
    COALESCE(measured.out_credit_per_1k * 2.5, m.cost_output_price_per_1k, m.output_price_per_1k / 3) AS cost_out,
    measured.in_credit_per_1k AS in_credit_per_1k,
    measured.out_credit_per_1k AS out_credit_per_1k
  FROM ai_model_config_models m
  JOIN ai_model_config c ON c.id = m.config_id
  LEFT JOIN measured ON measured.model_id = lower(m.model_id)
  WHERE c.owner_uuid IS NULL
    AND c.provider_code = 'trae'
    AND c.enabled = true
    AND m.enabled = true
    AND m.is_relay_public = true
    AND (m.metadata->>'billingMode' IS NULL OR m.metadata->>'billingMode' = 'token')
    AND COALESCE(m.metadata->>'pricingRule', '') <> 'trae-cost-x3-v1'
)
UPDATE ai_model_config_models m
SET cost_input_price_per_1k = ROUND(calc.cost_in, 6),
    cost_output_price_per_1k = ROUND(calc.cost_out, 6),
    input_price_per_1k = ROUND(calc.cost_in * 3, 6),
    output_price_per_1k = ROUND(calc.cost_out * 3, 6),
    points_multiplier = GREATEST(0.01, ROUND(GREATEST(calc.cost_in * 3, calc.cost_out * 3), 2)),
    metadata = (COALESCE(m.metadata, '{}'::jsonb) - 'pointsMultiplierLocked' - 'priceSource')
      || jsonb_build_object(
        'pricingRule', 'trae-cost-x3-v1',
        'creditCostCents', 2.5,
        'pricingBasis', CASE
          WHEN calc.in_credit_per_1k IS NOT NULL THEN '2026-11 实测 Trae 积分单价 × 2.5 分/积分 × 3 倍成本'
          ELSE '官方参考成本（分/千 token）× 3 倍成本（未取得实测积分单价，待复核）'
        END
      )
      || CASE
        WHEN calc.in_credit_per_1k IS NOT NULL THEN jsonb_build_object(
          'upstreamCreditRates', jsonb_build_object(
            'inputPer1k', calc.in_credit_per_1k,
            'outputPer1k', calc.out_credit_per_1k,
            'unit', '积分/千 token'
          )
        )
        ELSE '{}'::jsonb
      END,
    updated_at = now()
FROM calc
WHERE m.id = calc.id;

-- ── 3) SwiftAPI 折扣分组：真实折扣 × 官方成本 × 3 ──────────────────────────
WITH ratios(provider_code, ratio, group_note, discount_source) AS (
  VALUES
    ('swiftapi', 0.1::numeric, '国模自营主力池（0.1x）', '站点公开 group_ratio 国模自营/主力池 0.1，按配置名与公开倍率核定'),
    ('swiftapi_claude', 0.05::numeric, 'Claude 福利分组（0.05x）', '渠道配置说明明确 0.05x'),
    ('swiftapi_foreign', 0.3::numeric, '外模按量分组（0.3x）', '渠道配置说明明确 0.3x'),
    ('swiftapi_gpt', 0.1::numeric, 'GPT 福利分组（暂按 0.1x）', '福利分组未公开倍率，暂按同站主力 0.1x 估算，待核实')
),
base AS (
  SELECT
    m.id,
    r.ratio,
    r.group_note,
    r.discount_source,
    COALESCE(NULLIF(m.cost_input_price_per_1k, 0), m.input_price_per_1k / 3) AS official_cost_in,
    COALESCE(NULLIF(m.cost_output_price_per_1k, 0), m.output_price_per_1k / 3) AS official_cost_out
  FROM ai_model_config_models m
  JOIN ai_model_config c ON c.id = m.config_id
  JOIN ratios r ON r.provider_code = c.provider_code
  WHERE c.owner_uuid IS NULL
    AND c.enabled = true
    AND m.enabled = true
    AND m.is_relay_public = true
    AND (m.metadata->>'billingMode' IS NULL OR m.metadata->>'billingMode' = 'token')
    AND COALESCE(m.metadata->>'pricingRule', '') <> 'swiftapi-discount-x3-v1'
    AND (
      COALESCE(m.cost_input_price_per_1k, 0) > 0
      OR COALESCE(m.cost_output_price_per_1k, 0) > 0
      OR COALESCE(m.input_price_per_1k, 0) > 0
      OR COALESCE(m.output_price_per_1k, 0) > 0
    )
),
calc AS (
  SELECT
    id,
    ratio,
    group_note,
    discount_source,
    ROUND(GREATEST(official_cost_in, 0) * ratio, 6) AS cost_in,
    ROUND(GREATEST(official_cost_out, 0) * ratio, 6) AS cost_out
  FROM base
)
UPDATE ai_model_config_models m
SET cost_input_price_per_1k = calc.cost_in,
    cost_output_price_per_1k = calc.cost_out,
    input_price_per_1k = ROUND(calc.cost_in * 3, 6),
    output_price_per_1k = ROUND(calc.cost_out * 3, 6),
    points_multiplier = GREATEST(0.01, ROUND(GREATEST(calc.cost_in * 3, calc.cost_out * 3), 2)),
    metadata = (COALESCE(m.metadata, '{}'::jsonb) - 'pointsMultiplierLocked' - 'priceSource')
      || jsonb_build_object(
        'pricingRule', 'swiftapi-discount-x3-v1',
        'upstreamDiscountRatio', calc.ratio,
        'upstreamGroup', calc.group_note,
        'upstreamDiscountSource', calc.discount_source,
        'pricingBasis', '官方参考成本 × 分组真实折扣 × 3 倍成本（输入/输出分开）'
      ),
    updated_at = now()
FROM calc
WHERE m.id = calc.id;