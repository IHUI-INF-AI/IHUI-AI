-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 真钱账户 + AI 模拟盘（2026-12-19）
-- 真钱账户与智汇值分账：充值先入真钱本金，用户主动 1:1 手动兑换智汇值；
-- 分来源管理：本金可原路退回、收益可提现、赠金不可提现。
-- AI 模拟盘完全隔离，仅使用虚拟演示资金与模拟行情。

CREATE TABLE IF NOT EXISTS "fiat_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "available_cents" integer DEFAULT 0 NOT NULL,
  "frozen_cents" integer DEFAULT 0 NOT NULL,
  "principal_cents" integer DEFAULT 0 NOT NULL,
  "profit_cents" integer DEFAULT 0 NOT NULL,
  "gift_cents" integer DEFAULT 0 NOT NULL,
  "total_recharged_cents" integer DEFAULT 0 NOT NULL,
  "total_withdrawn_cents" integer DEFAULT 0 NOT NULL,
  "total_exchanged_cents" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fiat_transactions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" varchar(24) NOT NULL,
  "source" varchar(32) NOT NULL,
  "amount_cents" integer NOT NULL,
  "principal_delta_cents" integer DEFAULT 0 NOT NULL,
  "profit_delta_cents" integer DEFAULT 0 NOT NULL,
  "gift_delta_cents" integer DEFAULT 0 NOT NULL,
  "balance_after_cents" integer NOT NULL,
  "frozen_after_cents" integer DEFAULT 0 NOT NULL,
  "description" varchar(255),
  "reference_id" varchar(160),
  "related_order_no" varchar(64),
  "operator_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "fiat_withdrawals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "withdrawal_no" varchar(40) NOT NULL UNIQUE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "amount_cents" integer NOT NULL,
  "fee_cents" integer DEFAULT 0 NOT NULL,
  "actual_amount_cents" integer NOT NULL,
  "source" varchar(16) NOT NULL,
  "channel" varchar(16) NOT NULL,
  "recharge_order_no" varchar(64),
  "payment_method" varchar(32),
  "bank_card_id" varchar(64),
  "payout_account" varchar(160),
  "status" varchar(16) DEFAULT 'pending' NOT NULL,
  "reject_reason" varchar(255),
  "receipt_no" varchar(128),
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewed_at" timestamp with time zone,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_fiat_transactions_user_created_at"
  ON "fiat_transactions" ("user_id", "created_at");

--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_fiat_transactions_order_source"
  ON "fiat_transactions" ("related_order_no", "source")
  WHERE "related_order_no" IS NOT NULL;

--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_fiat_transactions_user_source_ref"
  ON "fiat_transactions" ("user_id", "source", "reference_id")
  WHERE "reference_id" IS NOT NULL;

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_fiat_withdrawals_user_created_at"
  ON "fiat_withdrawals" ("user_id", "created_at");

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_fiat_withdrawals_status_created_at"
  ON "fiat_withdrawals" ("status", "created_at");

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_fiat_withdrawals_recharge_order"
  ON "fiat_withdrawals" ("recharge_order_no");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "paper_trading_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "initial_capital_cents" integer DEFAULT 10000000 NOT NULL,
  "cash_cents" integer DEFAULT 10000000 NOT NULL,
  "position_qty_sats" integer DEFAULT 0 NOT NULL,
  "avg_cost_cents" integer DEFAULT 0 NOT NULL,
  "realized_pnl_cents" integer DEFAULT 0 NOT NULL,
  "fee_cents" integer DEFAULT 0 NOT NULL,
  "auto_enabled" boolean DEFAULT false NOT NULL,
  "run_count" integer DEFAULT 0 NOT NULL,
  "last_run_at" timestamp with time zone,
  "last_price_cents" integer DEFAULT 0 NOT NULL,
  "last_signal" varchar(16),
  "last_signal_reason" varchar(255),
  "price_history" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "paper_trading_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "account_id" uuid NOT NULL REFERENCES "paper_trading_accounts"("id") ON DELETE CASCADE,
  "side" varchar(8) NOT NULL,
  "qty_sats" integer NOT NULL,
  "price_cents" integer NOT NULL,
  "amount_cents" integer NOT NULL,
  "fee_cents" integer DEFAULT 0 NOT NULL,
  "pnl_cents" integer DEFAULT 0 NOT NULL,
  "signal" varchar(16) NOT NULL,
  "reason" varchar(255),
  "price_source" varchar(16) DEFAULT 'simulated' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_paper_trading_orders_user_created_at"
  ON "paper_trading_orders" ("user_id", "created_at");

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_paper_trading_orders_account_created_at"
  ON "paper_trading_orders" ("account_id", "created_at");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "paper_trading_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "account_id" uuid NOT NULL REFERENCES "paper_trading_accounts"("id") ON DELETE CASCADE,
  "price_cents" integer NOT NULL,
  "signal" varchar(16) NOT NULL,
  "reason" varchar(255),
  "equity_cents" integer NOT NULL,
  "cash_cents" integer NOT NULL,
  "position_qty_sats" integer NOT NULL,
  "auto" boolean DEFAULT false NOT NULL,
  "price_source" varchar(16) DEFAULT 'simulated' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_paper_trading_runs_user_created_at"
  ON "paper_trading_runs" ("user_id", "created_at");

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_paper_trading_runs_account_created_at"
  ON "paper_trading_runs" ("account_id", "created_at");
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
