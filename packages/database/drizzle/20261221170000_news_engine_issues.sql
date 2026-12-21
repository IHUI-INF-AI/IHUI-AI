-- 自有信源引擎自动成刊（日报/周报/月报）
CREATE TABLE IF NOT EXISTS "news_engine_issues" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "kind" varchar(16) NOT NULL,
  "period" varchar(32) NOT NULL,
  "title" varchar(300) NOT NULL,
  "overview" text,
  "item_count" integer NOT NULL DEFAULT 0,
  "source_count" integer NOT NULL DEFAULT 0,
  "model" varchar(160),
  "triggered_by" varchar(100),
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "generated_at" timestamptz NOT NULL DEFAULT now(),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "news_engine_issues_kind_period_uniq" UNIQUE ("kind", "period")
);

CREATE INDEX IF NOT EXISTS "news_engine_issues_generated_idx"
  ON "news_engine_issues" ("generated_at" DESC);