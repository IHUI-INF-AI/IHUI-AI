-- 说话人识别接入 DashScope「说话人识别」按次计费服务：
-- 官方按量价 3.33 元/千次 = 0.00333 元/次 = 0.333 分/次（1 积分 = 1 分）。
-- 此前 cost_unit_price 为 NULL，成本账只能标 unknown；按公开价补齐，零售价 2 分/次不变。
UPDATE ai_pricing
SET cost_unit_price = 0.333, updated_at = now()
WHERE model_id = 'speaker-recognition'
  AND billing_mode = 'per_call'
  AND expires_at IS NULL
  AND cost_unit_price IS NULL;