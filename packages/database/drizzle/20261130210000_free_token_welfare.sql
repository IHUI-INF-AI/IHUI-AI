-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 2026-11-30: 免费额度雷达（Token 羊毛）五张表落地。
-- 分五层对应产品能力：信源(free_token_sources) → 线索(free_token_candidates)
--   → 上架条目(free_token_offers) → 领取记录(free_token_claims) → 收集册(free_token_cards)。
-- 金额一律整数分(amount_cents)，避免浮点误差；周期键(cycle_key)让"今天已领/撤销"幂等。
-- 本轮只建表，不写入任何种子数据，信源由种子脚本单独灌入。

CREATE TABLE "free_token_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(200) NOT NULL,
	"slug" varchar(120) NOT NULL,
	"source_type" varchar(30) NOT NULL,
	"url" text NOT NULL,
	"homepage_url" text,
	"vendor_name" varchar(120),
	"tier" smallint DEFAULT 2 NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"fetch_interval_minutes" integer DEFAULT 60 NOT NULL,
	"last_fetched_at" timestamp with time zone,
	"last_status" varchar(20),
	"fail_count" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "free_token_sources_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE INDEX "ix_free_token_sources_enabled" ON "free_token_sources" USING btree ("enabled","last_fetched_at");
--> statement-breakpoint
CREATE INDEX "ix_free_token_sources_tier" ON "free_token_sources" USING btree ("tier");
--> statement-breakpoint
CREATE TABLE "free_token_candidates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source_id" uuid REFERENCES "free_token_sources"("id") ON DELETE SET NULL,
	"source_url" text NOT NULL,
	"raw_title" varchar(500),
	"raw_text" text,
	"raw_hash" varchar(64) NOT NULL,
	"prefilter_hit" boolean DEFAULT false NOT NULL,
	"prefilter_terms" varchar(300),
	"llm_verdict" varchar(20) DEFAULT 'pending' NOT NULL,
	"llm_reason" text,
	"llm_model" varchar(100),
	"llm_payload" jsonb,
	"offer_count" integer DEFAULT 0 NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"discovered_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "free_token_candidates_raw_hash_unique" UNIQUE("raw_hash")
);
--> statement-breakpoint
CREATE INDEX "ix_free_token_candidates_verdict" ON "free_token_candidates" USING btree ("llm_verdict","discovered_at");
--> statement-breakpoint
CREATE INDEX "ix_free_token_candidates_status" ON "free_token_candidates" USING btree ("status","discovered_at");
--> statement-breakpoint
CREATE TABLE "free_token_offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(160) NOT NULL,
	"provider" varchar(120) NOT NULL,
	"title" varchar(240) NOT NULL,
	"cadence" varchar(20) NOT NULL,
	"category" varchar(30) DEFAULT 'other' NOT NULL,
	"amount_text" varchar(200),
	"amount_cents" integer DEFAULT 0 NOT NULL,
	"amount_basis" text,
	"how_to_claim" text NOT NULL,
	"where_usable" text,
	"threshold" text,
	"valid_until" varchar(200),
	"deadline" timestamp with time zone,
	"verify_url" text,
	"verify_source_id" uuid REFERENCES "free_token_sources"("id") ON DELETE SET NULL,
	"claim_url" text,
	"claim_mode" varchar(20),
	"quote_snapshot" text,
	"quote_hash" varchar(64),
	"verify_status" varchar(20) DEFAULT 'unverified' NOT NULL,
	"status" varchar(20) DEFAULT 'active' NOT NULL,
	"miss_count" integer DEFAULT 0 NOT NULL,
	"last_checked_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"base_level" varchar(12) DEFAULT 'paper' NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sort_weight" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "free_token_offers_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE INDEX "ix_free_token_offers_status_cadence" ON "free_token_offers" USING btree ("status","cadence");
--> statement-breakpoint
CREATE INDEX "ix_free_token_offers_amount" ON "free_token_offers" USING btree ("status","amount_cents");
--> statement-breakpoint
CREATE INDEX "ix_free_token_offers_deadline" ON "free_token_offers" USING btree ("deadline");
--> statement-breakpoint
CREATE TABLE "free_token_claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"offer_id" uuid NOT NULL REFERENCES "free_token_offers"("id") ON DELETE CASCADE,
	"cycle_key" varchar(24) NOT NULL,
	"claimed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"amount_cents" integer DEFAULT 0 NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_free_token_claims_user_offer_cycle" ON "free_token_claims" USING btree ("user_id","offer_id","cycle_key");
--> statement-breakpoint
CREATE INDEX "ix_free_token_claims_user_time" ON "free_token_claims" USING btree ("user_id","claimed_at");
--> statement-breakpoint
CREATE TABLE "free_token_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
	"offer_id" uuid NOT NULL REFERENCES "free_token_offers"("id") ON DELETE CASCADE,
	"level" varchar(12) DEFAULT 'blue' NOT NULL,
	"best_level" varchar(12) DEFAULT 'blue' NOT NULL,
	"streak_count" integer DEFAULT 1 NOT NULL,
	"first_lit_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_lit_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "uq_free_token_cards_user_offer" ON "free_token_cards" USING btree ("user_id","offer_id");
--> statement-breakpoint
CREATE INDEX "ix_free_token_cards_user_level" ON "free_token_cards" USING btree ("user_id","best_level");
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
