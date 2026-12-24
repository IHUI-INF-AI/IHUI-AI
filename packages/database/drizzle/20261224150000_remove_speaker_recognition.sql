-- 说话人识别（speaker-recognition）因无百炼密钥不可用且成本过高，产品决定整体下线：
-- 删除该模型的计费定价行，避免模型经营页继续出现无对应能力的可售项。
DELETE FROM ai_pricing
WHERE model_id = 'speaker-recognition';