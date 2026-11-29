-- 2026-11-29: 手工出款回单与渠道退回凭证双唯一，冲突记录区分来源。
-- 1) withdrawal_payment_conflicts.kind 区分微信回单 / 手工完成回单 / 退回凭证；
-- 2) return_reference 加部分唯一索引，同一笔退回流水不能登记到两笔提现，防止重复退款。
ALTER TABLE "withdrawal_payment_conflicts"
  ADD COLUMN IF NOT EXISTS "kind" varchar(24) NOT NULL DEFAULT 'wechat_payment_no';

CREATE UNIQUE INDEX IF NOT EXISTS "withdrawal_flows_return_reference_uq"
  ON "withdrawal_flows" ("return_reference")
  WHERE "return_reference" IS NOT NULL;
