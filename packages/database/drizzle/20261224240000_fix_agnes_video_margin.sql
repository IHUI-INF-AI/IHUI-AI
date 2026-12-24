-- 修复 Agnes 视频旧档毛利倒挂：成本 39.6 分/秒（2K 最高档保守价），原售价 54 分/秒仅 1.36x，
-- 低于全线 3x 成本保底。该模型配置已禁用/非公开，但定价行仍可被显式指定调用；调至 3x=118.8。
UPDATE "ai_pricing"
SET "per_unit_price" = 118.8,
    "updated_at" = now()
WHERE "model_id" = 'agnes-video-2.5'
  AND "billing_mode" = 'per_video'
  AND ("expires_at" IS NULL OR "expires_at" > now())
  AND "per_unit_price" < 118.8;