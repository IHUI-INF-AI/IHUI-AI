-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-27 模型成本来源分账（官方指导价 ≠ 真实上游采购成本）
--
-- 1) 为模型配置表与媒体定价表增加成本来源/凭证/核验时间/备注字段。
-- 2) 存量成本统一标为 unverified（历史未核验）：官方指导价参考与售价倒推估算
--    都不能冒充真实采购成本；无法证明来源的数值不直接认定为估算或真实。
-- 3) 新写入的默认值也是 unverified，后续只有带凭证的核验/登记才可升级为
--    verified_purchase 或 account_pool_package。
-- 4) 本迁移可重复执行。

ALTER TABLE ai_model_config_models
  ADD COLUMN IF NOT EXISTS cost_source varchar(32) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS cost_evidence_ref varchar(500),
  ADD COLUMN IF NOT EXISTS cost_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS cost_note text;

ALTER TABLE ai_pricing
  ADD COLUMN IF NOT EXISTS cost_source varchar(32) NOT NULL DEFAULT 'unverified',
  ADD COLUMN IF NOT EXISTS cost_evidence_ref varchar(500),
  ADD COLUMN IF NOT EXISTS cost_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS cost_note text;

CREATE INDEX IF NOT EXISTS ai_model_config_models_cost_source_idx
  ON ai_model_config_models (cost_source);

CREATE INDEX IF NOT EXISTS ai_pricing_cost_source_idx
  ON ai_pricing (cost_source);

-- 明确不把存量成本自动标成 verified_purchase / account_pool_package。
-- 仅把历史上显式等于官方价或按售价/3倒推的条目保留原数值，来源交后台核验后登记。
COMMENT ON COLUMN ai_model_config_models.cost_source IS
  '成本来源：verified_purchase/account_pool_package/dynamic_upstream/official_reference/sale_derived_estimate/unverified/missing';
COMMENT ON COLUMN ai_pricing.cost_source IS
  '媒体成本来源：同 ai_model_config_models.cost_source；仅媒体计费行有成本金额';