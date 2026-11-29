-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
-- 打款失败原因独立于审核驳回原因：旧 payout_failed 单回填到 failure_reason，reject_reason 原值保留。
ALTER TABLE "withdrawal_flows" ADD COLUMN IF NOT EXISTS "failure_reason" varchar(500);

UPDATE "withdrawal_flows"
SET "failure_reason" = "reject_reason"
WHERE "failure_kind" = 'payout_failed'
  AND "failure_reason" IS NULL
  AND "reject_reason" IS NOT NULL;
