-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 智谱 GLM(免费) 免费型号零采购价纠正（2026-12-22）
-- 智谱免费渠道的 5 个免费模型零售价为 0，但 cost_* 两列为 NULL，历史补数因此无法落成本，
-- 大屏把真实免费调用误报成“成本未知”。仅对该免费渠道且零售价为 0 的模型归零，幂等。
UPDATE ai_model_config_models m
SET cost_input_price_per_1k = 0,
    cost_output_price_per_1k = 0,
    updated_at = now()
FROM ai_model_config c
WHERE m.config_id = c.id
  AND c.owner_uuid IS NULL
  AND c.provider_code = 'zhipu'
  AND c.name LIKE '%免费%'
  AND COALESCE(m.input_price_per_1k, 0) = 0
  AND COALESCE(m.output_price_per_1k, 0) = 0
  AND (
    m.cost_input_price_per_1k IS DISTINCT FROM 0
    OR m.cost_output_price_per_1k IS DISTINCT FROM 0
  );