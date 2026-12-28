-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- 智汇值商城兑换订单履约字段（2026-12-19）

ALTER TABLE "points_mall_orders" ADD COLUMN IF NOT EXISTS "status" varchar(16) DEFAULT 'pending' NOT NULL;
--> statement-breakpoint
ALTER TABLE "points_mall_orders" ADD COLUMN IF NOT EXISTS "fulfillment_note" text;
--> statement-breakpoint
ALTER TABLE "points_mall_orders" ADD COLUMN IF NOT EXISTS "fulfilled_by" uuid REFERENCES "users"("id") ON DELETE SET NULL;
--> statement-breakpoint
ALTER TABLE "points_mall_orders" ADD COLUMN IF NOT EXISTS "fulfilled_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "points_mall_orders" ADD COLUMN IF NOT EXISTS "cancelled_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "points_mall_orders" ADD COLUMN IF NOT EXISTS "cancel_reason" varchar(255);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "points_mall_orders_status_created_idx"
  ON "points_mall_orders" ("status", "created_at");