-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 2026-11-28 Agent BotInfo 全量参数接入
-- 官方接口：GET 上游 Bot 详情接口
-- 目标：把 BotInfo 的 24 个顶层字段及其嵌套字段全部落库，并保留原始 payload 与历史快照。

-- 1) agent_temperature：旧导入把 0.8 存成 80（integer 百分数），先无损转成小数。
ALTER TABLE "agents"
  ALTER COLUMN "agent_temperature" TYPE numeric(4, 3)
  USING (
    CASE
      WHEN "agent_temperature" IS NULL THEN NULL
      WHEN "agent_temperature" > 2 THEN "agent_temperature"::numeric / 100
      ELSE "agent_temperature"::numeric
    END
  );

-- 2) agents：BotInfo 全量字段
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_prompt_mode" varchar(32);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_prefix_prompt" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_model_id" varchar(64);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_model_name" varchar(200);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_variables_raw" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_top_k" integer;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_top_p" numeric(4, 3);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_context_round" integer;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_response_format" varchar(32);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_presence_penalty" numeric(4, 3);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_frequency_penalty" numeric(4, 3);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_model_parameters" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_bot_mode" integer;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_default_user_input_type" varchar(20);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_onboarding" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_prologue" text;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_plugins" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_workflows" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_knowledge" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_shortcut_commands" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_voices" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_media_config" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_background_image" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_suggest_reply" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_folder_id" varchar(64);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_owner_user_id" varchar(64);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_icon_url" text;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_description" text;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_create_time" bigint;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_update_time" bigint;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_raw" jsonb;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_source" varchar(32);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_status" varchar(20) NOT NULL DEFAULT 'never';
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_error" text;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_synced_at" timestamptz;
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_version" varchar(64);
ALTER TABLE "agents" ADD COLUMN IF NOT EXISTS "agent_config_hash" varchar(64);

CREATE INDEX IF NOT EXISTS "agents_agent_sync_idx"
  ON "agents" ("agent_config_status", "agent_config_synced_at");

-- 3) agent_variables：补齐 Agent Variable 的 enable / prompt_enable / channel 与原始对象
ALTER TABLE "agent_variables" ADD COLUMN IF NOT EXISTS "enabled" boolean DEFAULT true;
ALTER TABLE "agent_variables" ADD COLUMN IF NOT EXISTS "prompt_enable" boolean DEFAULT true;
ALTER TABLE "agent_variables" ADD COLUMN IF NOT EXISTS "channel" varchar(20) DEFAULT 'custom';
ALTER TABLE "agent_variables" ADD COLUMN IF NOT EXISTS "raw" jsonb;
ALTER TABLE "agent_variables" ADD COLUMN IF NOT EXISTS "synced_at" timestamptz;

-- 4) 每次版本变化的完整快照（agents.agent_config_raw 只留最新一版）
CREATE TABLE IF NOT EXISTS "agent_bot_snapshots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "agent_id" uuid NOT NULL,
  "bot_id" varchar(64) NOT NULL,
  "source" varchar(32) NOT NULL,
  "is_published" boolean,
  "version" varchar(64),
  "payload" jsonb NOT NULL,
  "payload_hash" varchar(64) NOT NULL,
  "fetched_at" timestamptz DEFAULT now() NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "agent_bot_snapshots_agent_hash_uniq"
  ON "agent_bot_snapshots" ("agent_id", "payload_hash");
CREATE INDEX IF NOT EXISTS "agent_bot_snapshots_agent_fetched_idx"
  ON "agent_bot_snapshots" ("agent_id", "fetched_at");
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
