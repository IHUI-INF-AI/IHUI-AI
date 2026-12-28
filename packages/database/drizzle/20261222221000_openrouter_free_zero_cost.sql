-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- OpenRouter :free 型号零采购价纠正（2026-12-22）
-- :free 变体上游按 $0 计费，但模型表个别行残留了付费版成本或 NULL，导致免费模型被算成
-- 负毛利或成本未知。统一按零成本落账：只改 OpenRouter 全局渠道、零售价为 0 的 :free 行，幂等。
UPDATE ai_model_config_models m
SET cost_input_price_per_1k = 0,
    cost_output_price_per_1k = 0,
    updated_at = now()
FROM ai_model_config c
WHERE m.config_id = c.id
  AND c.owner_uuid IS NULL
  AND c.provider_code = 'openrouter'
  AND m.model_id LIKE '%:free'
  AND COALESCE(m.input_price_per_1k, 0) = 0
  AND COALESCE(m.output_price_per_1k, 0) = 0
  AND (
    m.cost_input_price_per_1k IS DISTINCT FROM 0
    OR m.cost_output_price_per_1k IS DISTINCT FROM 0
  );