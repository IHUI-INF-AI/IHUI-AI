-- 事件聚簇人工归属锁定与模型三分类复核缓存
CREATE TABLE IF NOT EXISTS "news_engine_cluster_overrides" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "article_id" uuid NOT NULL REFERENCES "news_crawler_articles"("id") ON DELETE CASCADE,
  "action" varchar(24) NOT NULL,
  "anchor_article_id" uuid REFERENCES "news_crawler_articles"("id") ON DELETE SET NULL,
  "note" text,
  "updated_by" varchar(100),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "news_engine_cluster_overrides_article_uniq" UNIQUE ("article_id")
);

CREATE INDEX IF NOT EXISTS "news_engine_cluster_overrides_action_idx"
  ON "news_engine_cluster_overrides" ("action");

CREATE TABLE IF NOT EXISTS "news_engine_cluster_decisions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "pair_key" varchar(120) NOT NULL,
  "article_a_id" uuid NOT NULL,
  "article_b_id" uuid NOT NULL,
  "relation" varchar(24) NOT NULL,
  "confidence" real NOT NULL DEFAULT 0.5,
  "reason" text,
  "model" varchar(160),
  "reviewer_model" varchar(160),
  "reviewed" boolean NOT NULL DEFAULT false,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT "news_engine_cluster_decisions_pair_uniq" UNIQUE ("pair_key")
);

CREATE INDEX IF NOT EXISTS "news_engine_cluster_decisions_created_idx"
  ON "news_engine_cluster_decisions" ("created_at" DESC);