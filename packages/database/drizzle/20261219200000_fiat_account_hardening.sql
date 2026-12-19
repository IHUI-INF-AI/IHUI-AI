-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- 真钱账户加固：提现凭证/完成人、充值单级本金占用明细（2026-12-19）

ALTER TABLE "fiat_withdrawals" ADD COLUMN IF NOT EXISTS "receipt_voucher_url" varchar(512);
--> statement-breakpoint
ALTER TABLE "fiat_withdrawals" ADD COLUMN IF NOT EXISTS "completed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fiat_order_principal_usages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "order_no" varchar(64) NOT NULL,
  "source" varchar(16) NOT NULL,
  "amount_cents" integer NOT NULL,
  "reference_id" varchar(64) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_fiat_order_principal_usages_user_order"
  ON "fiat_order_principal_usages" ("user_id", "order_no");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_fiat_order_principal_usages_ref_order_source"
  ON "fiat_order_principal_usages" ("reference_id", "order_no", "source");