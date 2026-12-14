-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
--
-- 2026-12-15:模型上下文占位值治理(李总要求"必须是真实数据,彻底根治")。
--
-- 病根:ai_model_config_models.context_length 的列默认值是 32000,上游 /v1/models
-- 不返回窗口字段时同步腿也会写 32000。GLM-5.4 官方 1M 因此被显示成 32K。
-- 本次把 32000 视为"未知",清成 NULL;真实值由官方窗口表/上游显式字段重新填充。
-- 不再保留默认值:新行拿不到窗口就留 NULL,前端不展示,禁止再生成假值。

ALTER TABLE ai_model_config_models
  ALTER COLUMN context_length DROP DEFAULT;

UPDATE ai_model_config_models
  SET context_length = NULL
  WHERE context_length = 32000;

COMMENT ON COLUMN ai_model_config_models.context_length IS
  '模型最大上下文 tokens;NULL=未知,禁止用 32000 占位值冒充真实窗口';

DO $$ BEGIN
  ALTER TABLE ai_model_config_models
    ADD CONSTRAINT ai_model_config_models_context_length_positive
    CHECK (context_length IS NULL OR (context_length > 0 AND context_length <= 2000000));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;