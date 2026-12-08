-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-- 2026-11-30: 个人中枢批次 0 —— 工作项收件箱 + 云机登记 + 订阅规则(三张新表)。
--
-- 只建表,不改任何既有表、不迁移任何既有数据。三张表当前只有 work_items 会被批次 0 写入
-- (POST /api/hub/inbox/sync 的幂等投影);cloud_machines 与 hub_subscriptions 先落结构,
-- 等批次 2/3 的云机与事件源接上才写行,所以它们现在必须是空表而不是半成品数据。
--
-- 全部 IF NOT EXISTS:这份迁移允许在已经手工建过同名表的库上重复执行而不报错
-- (work_admission_tickets 的先例说明本仓存在"运行时建表",迁移不能假设自己是第一个到的)。

CREATE TABLE IF NOT EXISTS "work_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"ticket_id" varchar(100) NOT NULL,
	"parent_id" uuid,
	"title" varchar(200) NOT NULL,
	"goal" text NOT NULL,
	"stage" varchar(16) NOT NULL,
	"attention" varchar(16),
	"channel" varchar(16) NOT NULL,
	"workspace_id" uuid,
	"workspace_path" varchar(512),
	"executor" varchar(8) DEFAULT 'local' NOT NULL,
	"machine_id" uuid,
	"conversation_id" varchar(100),
	"result_summary" text,
	"artifacts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"unread" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "work_items_ticket_id_unique" ON "work_items" USING btree ("ticket_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "work_items_owner_stage_idx" ON "work_items" USING btree ("owner_user_id","stage");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "work_items_owner_created_idx" ON "work_items" USING btree ("owner_user_id","created_at");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "work_items" ADD CONSTRAINT "work_items_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "work_items" ADD CONSTRAINT "work_items_parent_id_work_items_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."work_items"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cloud_machines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"name" varchar(100),
	"image" varchar(200) DEFAULT 'ihui/agent:py312' NOT NULL,
	"volume_key" varchar(200) NOT NULL,
	"state" varchar(16) DEFAULT 'idle' NOT NULL,
	"browser_profile_id" uuid,
	"cpu_limit_millicores" integer DEFAULT 2000 NOT NULL,
	"mem_limit_mb" integer DEFAULT 4096 NOT NULL,
	"idle_hibernate_seconds" integer DEFAULT 300 NOT NULL,
	"last_active_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cloud_machines_owner_idx" ON "cloud_machines" USING btree ("owner_user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cloud_machines_volume_idx" ON "cloud_machines" USING btree ("volume_key");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "cloud_machines" ADD CONSTRAINT "cloud_machines_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "hub_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"name" varchar(200) NOT NULL,
	"source" varchar(16) NOT NULL,
	"match" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"action" varchar(16) DEFAULT 'create_item' NOT NULL,
	"tier" varchar(8) DEFAULT 'observe' NOT NULL,
	"template" jsonb NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"revision" varchar(64),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hub_subscriptions_owner_source_idx" ON "hub_subscriptions" USING btree ("owner_user_id","source");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hub_subscriptions_enabled_idx" ON "hub_subscriptions" USING btree ("enabled");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "hub_subscriptions" ADD CONSTRAINT "hub_subscriptions_owner_user_id_users_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
