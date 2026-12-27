-- 2026-12-20: 健康板块（AI 健康）—— 健康档案 + 指标流水。
-- 档案 1 用户 1 行（user_id 唯一）；指标流水窄表，手动录入与设备同步（Health Connect / HealthKit）共用，
-- external_id 配合 (user_id, source, external_id) 唯一索引做设备同步幂等去重（NULL 互不相等，手动记录不受约束）。

CREATE TABLE IF NOT EXISTS "health_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"height_cm" double precision,
	"birth_year" integer,
	"sex" varchar(10),
	"blood_type" varchar(8),
	"allergies" text,
	"chronic_conditions" text,
	"medications" text,
	"family_history" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_health_profiles_user" ON "health_profiles" USING btree ("user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "health_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"metric" varchar(24) NOT NULL,
	"value" double precision,
	"value_text" text,
	"unit" varchar(16) DEFAULT '' NOT NULL,
	"measured_at" timestamp with time zone NOT NULL,
	"source" varchar(24) DEFAULT 'manual' NOT NULL,
	"external_id" varchar(160),
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_health_records_user_time" ON "health_records" USING btree ("user_id","measured_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_health_records_user_metric_time" ON "health_records" USING btree ("user_id","metric","measured_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_health_records_user_source_external" ON "health_records" USING btree ("user_id","source","external_id");