-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 2026-12-26 SwiftAPI 国模主力池按「国内人民币官方牌价」重算成本与售价
--
-- 根因：2026-12-25 的 provider_true_cost_pricing 迁移把旧 cost 列当成官方参考成本，
-- 但 SwiftAPI 这几行的旧 cost 来自 LiteLLM/多源美元价 ×7.2，并不是国内官方人民币牌价：
--   kimi-k3       官方 20/100 元/百万，旧成本按 18/90 元/百万 → 对客只有 0.27x 官方价（应 0.30x）
--   kimi-k3.1-pro 官方 13/68 元/百万，旧成本按 18.72/93.6 元/百万 → 对客 0.432x/0.413x（高约 40%）
--   glm-5.4       官方 8/28 元/百万，旧成本按 10.08/31.68 元/百万 → 对客 0.378x/0.339x
--   qwen3.8-max   官方 12/36 元/百万，旧成本按 14.4/43.2 元/百万 → 对客 0.36x/0.36x
--   deepseek-v4.1-flash 官方高峰 2/8 元/百万，旧成本按 1.368/4.32 元/百万（美元参考价）→ 对客 0.205x/0.162x
--
-- 口径：SwiftAPI 国模主力池分组折扣 0.1，真实成本 = 官方牌价 × 0.1，对客售价 = 成本 × 3
-- （即官方价 0.30x，输入/输出分开）。单位均为「分/千 token」，×10 = 元/百万 token。
-- 幂等：按 metadata.pricingRule 判重，可重复执行。

WITH official(model_id, official_in, official_out) AS (
  VALUES
    ('kimi-k3',       2.0::numeric, 10.0::numeric),
    ('kimi-k3.1-pro', 1.3::numeric,  6.8::numeric),
    ('glm-5.4',       0.8::numeric,  2.8::numeric),
    ('qwen3.8-max',   1.2::numeric,  3.6::numeric),
    ('deepseek-v4.1-flash', 0.2::numeric, 0.8::numeric)
),
calc AS (
  SELECT
    m.id,
    o.model_id,
    o.official_in,
    o.official_out,
    ROUND(o.official_in * 0.1, 6) AS cost_in,
    ROUND(o.official_out * 0.1, 6) AS cost_out,
    ROUND(o.official_in * 0.3, 6) AS sale_in,
    ROUND(o.official_out * 0.3, 6) AS sale_out
  FROM ai_model_config_models m
  JOIN ai_model_config c ON c.id = m.config_id
  JOIN official o ON o.model_id = lower(m.model_id)
  WHERE c.owner_uuid IS NULL
    AND c.provider_code = 'swiftapi'
    AND c.enabled = true
    AND m.enabled = true
    AND m.is_relay_public = true
    AND (m.metadata->>'billingMode' IS NULL OR m.metadata->>'billingMode' = 'token')
    AND COALESCE(m.metadata->>'pricingRule', '') <> 'swiftapi-official-cny-x3-v1'
)
UPDATE ai_model_config_models m
SET cost_input_price_per_1k = calc.cost_in,
    cost_output_price_per_1k = calc.cost_out,
    input_price_per_1k = calc.sale_in,
    output_price_per_1k = calc.sale_out,
    points_multiplier = GREATEST(0.01, ROUND(GREATEST(calc.sale_in, calc.sale_out), 2)),
    metadata = (COALESCE(m.metadata, '{}'::jsonb) - 'pointsMultiplierLocked' - 'priceSource')
      || jsonb_build_object(
        'pricingRule', 'swiftapi-official-cny-x3-v1',
        'upstreamDiscountRatio', 0.1,
        'upstreamGroup', '国模自营主力池（0.1x）',
        'officialCurrency', 'CNY',
        'officialInputYuanPerMillion', calc.official_in * 10,
        'officialOutputYuanPerMillion', calc.official_out * 10,
        'pricingBasis', '国内官方人民币牌价 × 0.1 分组折扣 × 3 倍成本（输入/输出分开，对客 0.30x 官方价）'
      ),
    updated_at = now()
FROM calc
WHERE m.id = calc.id;
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
