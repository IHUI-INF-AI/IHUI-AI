-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 路由组（2026-12-20）：对标 Magpie routing group — group/<slug> 对外作为一个模型名，
-- 成员模型按 order / rotate / weight 策略排成有序候选，前一个失败自动切下一个。

CREATE TABLE IF NOT EXISTS "ai_relay_routing_groups" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" varchar(64) NOT NULL,
  "display_name" varchar(128),
  "strategy" varchar(16) DEFAULT 'order' NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "remark" varchar(500),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_relay_routing_groups_slug_unique"
  ON "ai_relay_routing_groups" ("slug");

--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ai_relay_routing_group_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "group_id" uuid NOT NULL REFERENCES "ai_relay_routing_groups"("id") ON DELETE CASCADE,
  "model" varchar(200) NOT NULL,
  "weight" integer DEFAULT 1 NOT NULL,
  "priority" integer DEFAULT 0 NOT NULL,
  "enabled" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);

--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "ai_relay_routing_group_members_group_idx"
  ON "ai_relay_routing_group_members" ("group_id");