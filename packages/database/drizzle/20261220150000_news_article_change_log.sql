-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
-- 资讯变更账本（2026-12-20）：由 news_articles 行级触发器记录公开态/精选态与可见字段变化，
-- 供 Agent 镜像同步接口（/api/news/agent/snapshot + /api/news/agent/ledger）做原子增删改追平。

CREATE TABLE IF NOT EXISTS "news_article_change_log" (
  "seq" bigserial PRIMARY KEY NOT NULL,
  "article_id" uuid NOT NULL,
  "changed_at" timestamp with time zone DEFAULT now() NOT NULL,
  "selected_before" boolean DEFAULT false NOT NULL,
  "selected_after" boolean DEFAULT false NOT NULL,
  "active_before" boolean DEFAULT false NOT NULL,
  "active_after" boolean DEFAULT false NOT NULL,
  "reason" varchar(24) DEFAULT 'update' NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ix_news_article_change_log_article"
  ON "news_article_change_log" ("article_id", "seq");

--> statement-breakpoint
CREATE OR REPLACE FUNCTION "news_articles_record_change"() RETURNS trigger AS $$
DECLARE
  old_active boolean := false;
  new_active boolean := false;
  old_selected boolean := false;
  new_selected boolean := false;
BEGIN
  IF (TG_OP = 'INSERT') THEN
    new_active := NEW.is_published AND NEW.status = 1;
    new_selected := new_active AND NEW.is_selected;
    IF (new_active OR NEW.is_selected) THEN
      INSERT INTO "news_article_change_log" (
        "article_id", "changed_at", "selected_before", "selected_after",
        "active_before", "active_after", "reason"
      )
      VALUES (NEW.id, now(), false, new_selected, false, new_active, 'insert');
    END IF;
    RETURN NEW;
  ELSIF (TG_OP = 'UPDATE') THEN
    old_active := OLD.is_published AND OLD.status = 1;
    new_active := NEW.is_published AND NEW.status = 1;
    old_selected := old_active AND OLD.is_selected;
    new_selected := new_active AND NEW.is_selected;
    IF (
      old_selected <> new_selected
      OR old_active <> new_active
      OR (
        NEW.is_selected = OLD.is_selected
        AND (
          NEW.title IS DISTINCT FROM OLD.title
          OR NEW.summary IS DISTINCT FROM OLD.summary
          OR NEW.source_url IS DISTINCT FROM OLD.source_url
          OR NEW.author_name IS DISTINCT FROM OLD.author_name
          OR NEW.original_published_at IS DISTINCT FROM OLD.original_published_at
          OR NEW.published_at IS DISTINCT FROM OLD.published_at
          OR NEW.ai_score IS DISTINCT FROM OLD.ai_score
          OR NEW.recommend_reason IS DISTINCT FROM OLD.recommend_reason
          OR NEW.story_public_id IS DISTINCT FROM OLD.story_public_id
          OR NEW.topic_tags IS DISTINCT FROM OLD.topic_tags
          OR NEW.category_id IS DISTINCT FROM OLD.category_id
          OR NEW.cover_image IS DISTINCT FROM OLD.cover_image
          OR NEW.is_pinned IS DISTINCT FROM OLD.is_pinned
        )
      )
    ) AND (old_selected OR new_selected OR old_active OR new_active) THEN
      INSERT INTO "news_article_change_log" (
        "article_id", "changed_at", "selected_before", "selected_after",
        "active_before", "active_after", "reason"
      )
      VALUES (NEW.id, now(), old_selected, new_selected, old_active, new_active, 'update');
    END IF;
    RETURN NEW;
  ELSIF (TG_OP = 'DELETE') THEN
    old_active := OLD.is_published AND OLD.status = 1;
    old_selected := old_active AND OLD.is_selected;
    IF (old_active OR OLD.is_selected) THEN
      INSERT INTO "news_article_change_log" (
        "article_id", "changed_at", "selected_before", "selected_after",
        "active_before", "active_after", "reason"
      )
      VALUES (OLD.id, now(), old_selected, false, old_active, false, 'delete');
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

--> statement-breakpoint
DROP TRIGGER IF EXISTS "news_articles_change_log_trg" ON "news_articles";

--> statement-breakpoint
CREATE TRIGGER "news_articles_change_log_trg"
  AFTER INSERT OR UPDATE OR DELETE ON "news_articles"
  FOR EACH ROW EXECUTE FUNCTION "news_articles_record_change"();
