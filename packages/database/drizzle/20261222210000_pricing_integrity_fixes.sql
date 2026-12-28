-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 定价完整性修复（2026-12-22）
-- 1) 媒体日常价回到 成本×3，保证限时活动 0.60 折后仍有 成本×1.8 毛利：
--    MAGI-2 三别名 74 -> 150 分/秒（成本 50）；MOSS-Image 45 -> 90 分/张（成本 30）。
-- 2) swiftapi_gpt / gpt-6.3-astra 补齐缺失成本：ip/op 零售价 ÷ 3 = 1.44 / 7.2 分/千。
-- 3) 清理 17 条历史脏倍率（仅未锁定行）：下调到各自的成本×3 目标，
--    修复旧版关键词推断/旧旗舰档遗留值把同组模型一起抬高的问题。
-- 幂等：全部带现值/成本条件，重复执行不会改动已修复数据。

UPDATE ai_pricing
SET per_unit_price = 150, updated_at = now()
WHERE model_id IN ('magi-2', 'magi-2-preview', 'magi-2-preview-latest')
  AND billing_mode = 'per_video'
  AND expires_at IS NULL
  AND cost_unit_price = 50
  AND per_unit_price = 74;

UPDATE ai_pricing
SET per_unit_price = 90, updated_at = now()
WHERE model_id = 'openmoss-team/moss-image'
  AND billing_mode = 'per_image'
  AND expires_at IS NULL
  AND cost_unit_price = 30
  AND per_unit_price = 45;

UPDATE ai_model_config_models m
SET cost_input_price_per_1k = 1.44,
    cost_output_price_per_1k = 7.2,
    updated_at = now()
FROM ai_model_config c
WHERE m.config_id = c.id
  AND c.owner_uuid IS NULL
  AND c.provider_code = 'swiftapi_gpt'
  AND m.model_id = 'gpt-6.3-astra'
  AND m.cost_input_price_per_1k IS NULL
  AND m.cost_output_price_per_1k IS NULL
  AND m.input_price_per_1k = 4.32
  AND m.output_price_per_1k = 21.6;

UPDATE ai_model_config_models m
SET points_multiplier = v.target,
    updated_at = now()
FROM ai_model_config c,
  (VALUES
    ('openrouter', 'sao10k/l3-lunaris-8b', 0.11::numeric),
    ('opencode_zen', 'gpt-5-nano', 0.96::numeric),
    ('siliconflow', 'deepseek-ai/deepseek-r1-0528-qwen3-8b', 0.20::numeric),
    ('openrouter', '~deepseek/deepseek-v4-flash-latest', 0.65::numeric),
    ('cloudflare_workers_ai', '@cf/meta/llama-guard-3-8b', 1.05::numeric),
    ('openrouter', 'deepseek-chat', 0.91::numeric),
    ('cloudflare_workers_ai', '@cf/meta/llama-4-scout-17b-16e-instruct', 1.84::numeric),
    ('huggingface', 'meta-llama/llama-3.3-70b-instruct', 1.54::numeric),
    ('cloudflare_workers_ai', '@cf/qwen/qwen2.5-coder-32b-instruct', 2.16::numeric),
    ('openrouter', 'meta-llama/llama-4-maverick', 2.16::numeric),
    ('openrouter', 'qwen3.8-27b', 6.48::numeric),
    ('openrouter', 'qwen3.8-max-0902', 10.70::numeric),
    ('openrouter', 'qwen-plus', 2.60::numeric),
    ('openrouter', 'qwen3.8-2.4t-a95b', 12.96::numeric),
    ('opencode_zen', 'deepseek-v4-flash', 1.11::numeric),
    ('opencode_zen', 'opencode/deepseek-v4-flash-free', 1.11::numeric),
    ('opencode_zen', 'deepseek-v4-flash-free', 1.11::numeric)
  ) AS v(provider_code, model_id, target)
WHERE m.config_id = c.id
  AND c.owner_uuid IS NULL
  AND c.provider_code = v.provider_code
  AND m.model_id = v.model_id
  AND COALESCE((m.metadata ->> 'pointsMultiplierLocked')::boolean, false) = false
  AND m.points_multiplier > v.target;
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
