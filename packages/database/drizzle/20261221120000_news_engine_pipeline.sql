-- 资讯生产流水线：配置、运行记录与人工评分更正
CREATE TABLE IF NOT EXISTS "news_engine_pipeline_settings" (
  "id" integer PRIMARY KEY DEFAULT 1,
  "config" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "news_engine_pipeline_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "status" varchar(32) NOT NULL DEFAULT 'completed',
  "mode" varchar(16) NOT NULL DEFAULT 'heuristic',
  "triggered_by" varchar(100),
  "started_at" timestamptz NOT NULL DEFAULT now(),
  "finished_at" timestamptz,
  "candidates" integer NOT NULL DEFAULT 0,
  "prefilter_passed" integer NOT NULL DEFAULT 0,
  "selected_count" integer NOT NULL DEFAULT 0,
  "processed_count" integer NOT NULL DEFAULT 0,
  "model_calls" integer NOT NULL DEFAULT 0,
  "budget_limit" integer NOT NULL DEFAULT 0,
  "duration_ms" integer,
  "summary" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "errors" jsonb NOT NULL DEFAULT '[]'::jsonb
);

CREATE INDEX IF NOT EXISTS "news_engine_pipeline_runs_started_idx"
  ON "news_engine_pipeline_runs" ("started_at" DESC);
CREATE INDEX IF NOT EXISTS "news_engine_pipeline_runs_status_idx"
  ON "news_engine_pipeline_runs" ("status");

CREATE TABLE IF NOT EXISTS "news_engine_article_feedback" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "article_id" uuid NOT NULL REFERENCES "news_crawler_articles"("id") ON DELETE CASCADE,
  "human_score" integer,
  "override_selected" boolean,
  "corrected_fields" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "note" text,
  "judged_by" varchar(100),
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "news_engine_article_feedback_article_idx"
  ON "news_engine_article_feedback" ("article_id");
CREATE INDEX IF NOT EXISTS "news_engine_article_feedback_created_idx"
  ON "news_engine_article_feedback" ("created_at" DESC);