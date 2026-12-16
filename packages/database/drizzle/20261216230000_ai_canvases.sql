-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- AI 无限画布(2026-12-16): Web 与 RN 共用同一份画布文档(节点/连线/视口)。
-- 幂等: IF NOT EXISTS; 同一账号在两端读写同一行, version 做乐观锁。
CREATE TABLE IF NOT EXISTS "ai_canvases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" varchar(200) DEFAULT '未命名画布' NOT NULL,
  "document" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "ai_canvases_user_updated_idx"
  ON "ai_canvases" ("user_id", "updated_at");