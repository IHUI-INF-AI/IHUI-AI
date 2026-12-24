-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- 清理 4 条上游单位错误导致的 W&B 异常天价定价行:
--   单价超过 ¥10000/百万 token,零调用且无模型配置,属于错误目录数据。
DELETE FROM ai_pricing
WHERE billing_mode = 'token'
  AND model_id IN (
    'wandb/zai-org/glm-4.5',
    'wandb/zai-org/GLM-4.5',
    'wandb/microsoft/phi-4-mini-instruct',
    'wandb/microsoft/Phi-4-mini-instruct'
  );