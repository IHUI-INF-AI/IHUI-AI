-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 补齐 SwiftAPI 生图渠道 4 个模型缺失的采购成本列（2026-12-24）
-- gpt-image-2.5-flare / gpt-image-2.5-sunburst / gpt-image-2.6-sunburst / gpt-image-2.6-flare
-- 此前挂牌与成本列为 0/NULL，经营分析判为“成本未知”；按同渠道已有 gpt-image-2 / gpt-image-2.5
-- 行对齐为 6.75/13.5 挂牌、2.25/4.5 采购成本，不改变按张计费价与用户实际扣费，幂等。
UPDATE ai_model_config_models
SET input_price_per_1k = 6.75,
    output_price_per_1k = 13.5,
    cost_input_price_per_1k = 2.25,
    cost_output_price_per_1k = 4.5,
    updated_at = now()
WHERE id IN (482056, 482057, 482058, 482059)
  AND model_id IN (
    'gpt-image-2.5-flare',
    'gpt-image-2.5-sunburst',
    'gpt-image-2.6-sunburst',
    'gpt-image-2.6-flare'
  )
  AND input_price_per_1k = 0
  AND output_price_per_1k = 0
  AND cost_input_price_per_1k IS NULL
  AND cost_output_price_per_1k IS NULL;