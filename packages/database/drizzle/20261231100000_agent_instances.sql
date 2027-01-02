-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

-- 2026-12-31 6 万席位专项 AT6-P1-02：agent_instances 席位心跳表。
-- 6 万「席位」口径（可寻址、可在线、可互通、可领任务），不是 6 万模型并发推理。
-- 分层联邦：tier = hq(总部) / dept(60 部) / group(1000 组) / seat(6 万席)，parent_key 串成树。
-- 可重复执行（IF NOT EXISTS）。

CREATE TABLE IF NOT EXISTS "agent_instances" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "instance_key" varchar(160) NOT NULL,
  "agent_id" varchar(128) NOT NULL,
  "team_id" uuid,
  "parent_key" varchar(160),
  "tier" varchar(16) DEFAULT 'seat' NOT NULL,
  "status" varchar(16) DEFAULT 'online' NOT NULL,
  "capabilities" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "heartbeat_seq" bigint DEFAULT 0 NOT NULL,
  "last_heartbeat_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

-- 席位唯一键：心跳批量 upsert 的冲突目标（ON CONFLICT (instance_key)）
CREATE UNIQUE INDEX IF NOT EXISTS "agent_instances_key_uq" ON "agent_instances" USING btree ("instance_key");
-- 在线判定 / 离线清扫：WHERE last_heartbeat_at < cutoff
CREATE INDEX IF NOT EXISTS "agent_instances_heartbeat_idx" ON "agent_instances" USING btree ("last_heartbeat_at");
-- 按部门/小组父节点列下属席位（联邦树向下查）
CREATE INDEX IF NOT EXISTS "agent_instances_parent_idx" ON "agent_instances" USING btree ("parent_key");
CREATE INDEX IF NOT EXISTS "agent_instances_team_idx" ON "agent_instances" USING btree ("team_id");
CREATE INDEX IF NOT EXISTS "agent_instances_agent_idx" ON "agent_instances" USING btree ("agent_id");

ALTER TABLE "agent_instances" DROP CONSTRAINT IF EXISTS "agent_instances_tier_check";
ALTER TABLE "agent_instances" ADD CONSTRAINT "agent_instances_tier_check" CHECK ("tier" IN ('hq', 'dept', 'group', 'seat'));
ALTER TABLE "agent_instances" DROP CONSTRAINT IF EXISTS "agent_instances_status_check";
ALTER TABLE "agent_instances" ADD CONSTRAINT "agent_instances_status_check" CHECK ("status" IN ('online', 'offline', 'draining'));
