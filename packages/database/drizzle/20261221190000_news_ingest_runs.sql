CREATE TABLE IF NOT EXISTS "news_engine_ingest_runs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "trigger" varchar(48) DEFAULT 'scheduler' NOT NULL,
  "sources" integer DEFAULT 0 NOT NULL,
  "fetched" integer DEFAULT 0 NOT NULL,
  "inserted" integer DEFAULT 0 NOT NULL,
  "skipped" integer DEFAULT 0 NOT NULL,
  "failed" integer DEFAULT 0 NOT NULL,
  "duration_ms" integer DEFAULT 0 NOT NULL,
  "budget_limit" integer DEFAULT 0 NOT NULL,
  "budget_exhausted" boolean DEFAULT false NOT NULL,
  "summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "news_engine_ingest_runs_created_idx" ON "news_engine_ingest_runs" USING btree ("created_at");