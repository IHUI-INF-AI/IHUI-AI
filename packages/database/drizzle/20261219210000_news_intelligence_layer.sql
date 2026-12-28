-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]: news-intelligence-layer-20261219

-- 资讯情报层（2026-12-19）：把资讯从「标题 + 摘要列表」升级为可解释的 AI 情报流。
-- 1) 文章补齐 AI 评分、推荐理由、原文链接、原文发布时间、事件归属与精选标记；
-- 2) 新增热点事件表（多源讨论聚合）；3) 新增 AI 日报/周报/月报表。

ALTER TABLE "news_articles"
  ADD COLUMN IF NOT EXISTS "external_id" varchar(64),
  ADD COLUMN IF NOT EXISTS "source_url" varchar(1024),
  ADD COLUMN IF NOT EXISTS "original_title" varchar(300),
  ADD COLUMN IF NOT EXISTS "original_published_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "ai_score" integer,
  ADD COLUMN IF NOT EXISTS "recommend_reason" varchar(500),
  ADD COLUMN IF NOT EXISTS "is_selected" boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS "story_public_id" varchar(64),
  ADD COLUMN IF NOT EXISTS "topic_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
  ADD COLUMN IF NOT EXISTS "ingest_source" varchar(32);

--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ux_news_articles_external_id"
  ON "news_articles" ("external_id")
  WHERE "external_id" IS NOT NULL;

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_news_articles_story_public_id"
  ON "news_articles" ("story_public_id")
  WHERE "story_public_id" IS NOT NULL;

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_news_articles_selected_published"
  ON "news_articles" ("is_selected", "status", "published_at" DESC);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_news_articles_ai_score"
  ON "news_articles" ("ai_score" DESC);

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "news_hot_topics" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "story_public_id" varchar(64) NOT NULL UNIQUE,
  "external_item_id" varchar(64),
  "rank" integer DEFAULT 0 NOT NULL,
  "title" varchar(300) NOT NULL,
  "summary" text,
  "source_name" varchar(120),
  "original_url" varchar(1024),
  "source_count" integer DEFAULT 0 NOT NULL,
  "signal_count" integer DEFAULT 0 NOT NULL,
  "participant_count" integer DEFAULT 0 NOT NULL,
  "source_names" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "latest_at" timestamp with time zone,
  "fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_news_hot_topics_rank"
  ON "news_hot_topics" ("rank");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "news_reports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "report_key" varchar(64) NOT NULL UNIQUE,
  "kind" varchar(16) NOT NULL,
  "period" varchar(32) NOT NULL,
  "title" varchar(300),
  "summary" text,
  "payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "generated_at" timestamp with time zone,
  "fetched_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_news_reports_kind_period"
  ON "news_reports" ("kind", "period" DESC);