-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌‌​​​‍‍​‌‌‌​‌​​‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌‌​‌‍‍​​‌‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 媒体代理计费补全（2026-12-22 第三轮）
-- 背景：厂商代理端点的图片/视频/编辑/3D/水印/语音大量未计费，或按次固定价远低于上游成本；
-- 本轮把端点接入 media-billing 后，补齐对应定价行与真实成本（单位=分，1 元=100 分）。
-- 活动折扣由 applyPromotionToUnitPrice 以 cost×1.8 保底，以下成本均按官方公开价保守取整。
-- 幂等：UPDATE 均带旧值条件；INSERT 仅当该 model 当前无生效行。

-- 一、既有行：把低于成本的按次价调到成本×3，并补齐成本
UPDATE ai_pricing
SET per_unit_price = 60, cost_unit_price = 20, updated_at = now()
WHERE model_id = 'image-edit' AND billing_mode = 'per_image'
  AND per_unit_price = 20 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 66, cost_unit_price = 22, updated_at = now()
WHERE model_id IN ('jimeng4', 'jimeng_t2i_v40') AND billing_mode = 'per_image'
  AND per_unit_price = 20 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 60, cost_unit_price = 20, updated_at = now()
WHERE model_id = 'jimeng_t2i_v31' AND billing_mode = 'per_image'
  AND per_unit_price = 20 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 540, cost_unit_price = 180, updated_at = now()
WHERE model_id = 'hunyuan3d' AND billing_mode = 'per_call'
  AND per_unit_price = 30 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 960, cost_unit_price = 320, updated_at = now()
WHERE model_id = 'video-compose' AND billing_mode = 'per_call'
  AND per_unit_price = 30 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET cost_unit_price = 5, updated_at = now()
WHERE model_id = 'watermark-image' AND billing_mode = 'per_image'
  AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 600, cost_unit_price = 200, updated_at = now()
WHERE model_id = 'watermark-video' AND billing_mode = 'per_video'
  AND per_unit_price = 100 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 60, cost_unit_price = 20, updated_at = now()
WHERE model_id = 'cosyvoice-v2' AND billing_mode = 'per_call'
  AND per_unit_price = 2 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 60, cost_unit_price = 20, updated_at = now()
WHERE model_id = 'paraformer-v2' AND billing_mode = 'per_call'
  AND per_unit_price = 2 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 60, cost_unit_price = 20, updated_at = now()
WHERE model_id = 'whisper-1' AND billing_mode = 'per_call'
  AND per_unit_price = 5 AND cost_unit_price IS NULL AND expires_at IS NULL;

UPDATE ai_pricing
SET per_unit_price = 150, cost_unit_price = 50, updated_at = now()
WHERE model_id = 'gpt-4o-mini-tts' AND billing_mode = 'per_call'
  AND per_unit_price = 5 AND cost_unit_price IS NULL AND expires_at IS NULL;

-- Agnes 视频按每秒计费：2.5 的 1080P/2K 成本高于 720P，取 2K 成本 39.6 保底；
-- 2.5-flash 限时免费但刊例价 18 分/秒，成本按 18 登记，活动结束不会倒挂。
UPDATE ai_pricing
SET cost_unit_price = 39.6, updated_at = now()
WHERE model_id = 'agnes-video-2.5' AND billing_mode = 'per_video'
  AND cost_unit_price = 18 AND expires_at IS NULL;

UPDATE ai_pricing
SET cost_unit_price = 18, updated_at = now()
WHERE model_id = 'agnes-video-2.5-flash' AND billing_mode = 'per_video'
  AND cost_unit_price = 0 AND expires_at IS NULL;

-- 二、新增活跃定价行（此前无行，代理端点接入计费后会 503，补齐后才能卖）
INSERT INTO ai_pricing (
  model_id, input_token_price, output_token_price,
  billing_mode, per_unit_price, cost_unit_price, video_unit, region_pricing, currency
)
SELECT v.model_id, 0, 0, v.mode, v.unit, v.cost, v.vunit, '{"cn":1.0}'::jsonb, 'CNY'
FROM (VALUES
  -- 图片（分/张）
  ('wanx-v1',                         'per_image', 48.000000::numeric,  16.000000::numeric, NULL::text),
  ('qwen-image',                      'per_image', 72.000000::numeric,  24.000000::numeric, NULL::text),
  ('wan2.5-t2i-preview',              'per_image', 72.000000::numeric,  24.000000::numeric, NULL::text),
  ('wan2.6-t2i',                      'per_image', 72.000000::numeric,  24.000000::numeric, NULL::text),
  ('wan2.6-image',                    'per_image', 90.000000::numeric,  30.000000::numeric, NULL::text),
  ('qwen-image-edit',                 'per_image', 90.000000::numeric,  30.000000::numeric, NULL::text),
  ('wanx-x-paintlava',                'per_image', 90.000000::numeric,  30.000000::numeric, NULL::text),
  ('wanx-style-transfer',             'per_image', 90.000000::numeric,  30.000000::numeric, NULL::text),
  ('wanx-background-generation-v2',   'per_image', 90.000000::numeric,  30.000000::numeric, NULL::text),
  ('wanx-virtual-try-on-v1',          'per_image', 90.000000::numeric,  30.000000::numeric, NULL::text),
  ('doubao-pro',                      'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text),
  ('doubao-lite',                     'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text),
  ('doubao-seedream-3-0-t2i-250415',  'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text),
  ('doubao-seededit-3-0-i2i-250628',  'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text),
  ('doubao-image-edit-2.0',           'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text),
  ('imagen-3.0-generate-002',         'per_image', 66.000000::numeric,  22.000000::numeric, NULL::text),
  ('imagen-4.0-generate-001',         'per_image', 87.000000::numeric,  29.000000::numeric, NULL::text),
  -- 视频（分/秒；480P 为基准单位，720P/1080P/4K 由 videoResolutionFactor 放大）
  ('wan2.5-t2v-plus',                 'per_video', 90.000000::numeric,  30.000000::numeric, 'second'::text),
  ('wan2.5-t2v-preview',              'per_video', 90.000000::numeric,  30.000000::numeric, 'second'::text),
  ('wan2.5-i2v-preview',              'per_video', 108.000000::numeric, 36.000000::numeric, 'second'::text),
  ('wan2.6-t2v',                      'per_video', 90.000000::numeric,  30.000000::numeric, 'second'::text),
  ('wanx2.1-t2v-turbo',               'per_video', 72.000000::numeric,  24.000000::numeric, 'second'::text),
  ('wanx2.1-t2v-plus',                'per_video', 210.000000::numeric, 70.000000::numeric, 'second'::text),
  ('veo-3.1-generate-preview',        'per_video', 864.000000::numeric, 288.000000::numeric, 'second'::text),
  ('veo-3.1-fast-generate-preview',   'per_video', 324.000000::numeric, 108.000000::numeric, 'second'::text),
  ('doubao-seedance-2-0',             'per_video', 300.000000::numeric, 100.000000::numeric, 'second'::text),
  ('doubao-seedance-2-0-fast',        'per_video', 240.000000::numeric, 80.000000::numeric, 'second'::text),
  ('kling-v3',                        'per_video', 180.000000::numeric, 60.000000::numeric, 'second'::text),
  ('kling-v3-omni',                   'per_video', 240.000000::numeric, 80.000000::numeric, 'second'::text),
  -- 可灵图像（与视频同名模型不同计费模式，按模式判重）
  ('kling-v3',                        'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text),
  ('kling-v3-omni',                   'per_image', 60.000000::numeric,  20.000000::numeric, NULL::text)
) AS v(model_id, mode, unit, cost, vunit)
WHERE NOT EXISTS (
  SELECT 1 FROM ai_pricing p
  WHERE p.model_id = v.model_id
    AND p.billing_mode = v.mode
    AND p.effective_at <= now()
    AND (p.expires_at IS NULL OR p.expires_at > now())
);
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​‌​​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍‌​​‌​‌​‍‍‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌‌​​​‍‍​‌‌‌​‌​​‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌‌​‌‍‍​​‌‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠