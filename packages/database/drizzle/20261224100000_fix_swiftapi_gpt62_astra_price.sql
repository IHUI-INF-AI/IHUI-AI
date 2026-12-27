-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 修正 SwiftAPI GPT-6.2 Astra 挂牌价低于采购成本的倒挂（2026-12-24）
-- 该渠道行挂牌 4.32/21.6 分/千 token，低于采购成本 5.76/28.8，按 1.2 倍率估算毛利约 -11.1%；
-- 实际计费与公开目录使用同模型官方基础价 17.28/86.4，仅该渠道行未对齐。对齐挂牌价后毛利约 72.2%，
-- 不改变用户实际计费价格、采购成本与倍率，幂等。
UPDATE ai_model_config_models
SET input_price_per_1k = 17.28,
    output_price_per_1k = 86.4,
    updated_at = now()
WHERE id = 480425
  AND model_id = 'gpt-6.2-astra'
  AND input_price_per_1k = 4.32
  AND output_price_per_1k = 21.6
  AND cost_input_price_per_1k = 5.76
  AND cost_output_price_per_1k = 28.8;