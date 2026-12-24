-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 修复个人号池（Trae / WorkBuddy）公开模型输入侧售价低于保守成本口径的问题：
-- 成本按「5 元 / 2000 积分 = 0.25 分/积分」保守上限，每千 token 成本 = points_multiplier × 0.25 分。
-- 原售价沿用官方参考成本×3，未覆盖个人号池成本，输入侧出现 0.73x~2.00x 毛利，甚至低于成本。
-- 按全线 LLM 成本×3 保底，将输入价上调到「个人号池成本×3」与原价取高；输出侧已高于 3x，保持不动。
-- 同时更新 ai_pricing 当前生效 token 行，避免展示/计费仍走旧价。

UPDATE "ai_model_config_models" AS m
SET "input_price_per_1k" = GREATEST(COALESCE(m."input_price_per_1k", 0), v.target_in),
    "updated_at" = now()
FROM (VALUES
  ('DeepSeek-V4-Pro-Official', 6.420000),
  ('Doubao-Seed-2.1-Pro', 13.890000),
  ('Doubao-Seed-2.1-Turbo', 3.765000),
  ('Doubao-Seed-Code', 1.815000),
  ('Doubao-Seed-Evolving', 7.215000),
  ('Kuka-T', 3.570000),
  ('glm-5.4', 7.132500),
  ('kimi-k3', 20.250000),
  ('kimi-k3.1-pro', 21.060000),
  ('mimo-v2.6-flash', 0.457500),
  ('mimo-v2.6-pro', 1.410000),
  ('qwen3.8-flash', 0.765000),
  ('qwen3.8-max', 9.720000),
  ('qwen4-max', 6.930000),
  ('step-5-preview', 4.380000),
  ('deepseek-v4.1-flash', 0.082500)
) AS v(model_id, target_in)
WHERE lower(m."model_id") = lower(v.model_id)
  AND m."enabled" = true
  AND m."is_relay_public" = true
  AND m."config_id" IN (
    SELECT id FROM "ai_model_config"
    WHERE provider_code LIKE 'trae%' OR provider_code LIKE 'workbuddy%'
  );

UPDATE "ai_pricing" AS p
SET "input_token_price" = GREATEST(COALESCE(p."input_token_price", 0), v.target_in),
    "updated_at" = now()
FROM (VALUES
  ('DeepSeek-V4-Pro-Official', 6.420000),
  ('Doubao-Seed-2.1-Pro', 13.890000),
  ('Doubao-Seed-2.1-Turbo', 3.765000),
  ('Doubao-Seed-Code', 1.815000),
  ('Doubao-Seed-Evolving', 7.215000),
  ('Kuka-T', 3.570000),
  ('glm-5.4', 7.132500),
  ('kimi-k3', 20.250000),
  ('kimi-k3.1-pro', 21.060000),
  ('mimo-v2.6-flash', 0.457500),
  ('mimo-v2.6-pro', 1.410000),
  ('qwen3.8-flash', 0.765000),
  ('qwen3.8-max', 9.720000),
  ('qwen4-max', 6.930000),
  ('step-5-preview', 4.380000),
  ('deepseek-v4.1-flash', 0.082500)
) AS v(model_id, target_in)
WHERE lower(p."model_id") = lower(v.model_id)
  AND p."billing_mode" = 'token'
  AND p."effective_at" <= now()
  AND (p."expires_at" IS NULL OR p."expires_at" > now());
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
