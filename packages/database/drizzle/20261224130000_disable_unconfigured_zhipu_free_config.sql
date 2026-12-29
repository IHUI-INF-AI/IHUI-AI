-- 智谱 GLM(免费)全局渠道仅存占位密钥、实际调用全部回退到豆包：下线该配置，
-- 避免公开目录与聊天模型列表继续展示不可真实调用的智谱模型。
-- 幂等；若日后配置真实智谱免费密钥，可重新启用配置与对应模型行。
UPDATE ai_model_config
SET enabled = false, updated_at = now()
WHERE id = 12
  AND provider_code = 'zhipu'
  AND owner_uuid IS NULL
  AND enabled = true;