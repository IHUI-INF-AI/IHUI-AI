-- AT6-P2-02 消息分区表 agent_messages + 按天分区滚动建表/裁剪函数
-- 幂等：重复执行不报错；分区由 ensure_agent_messages_partitions 滚动创建，默认分区兜底不丢消息。
CREATE TABLE IF NOT EXISTS "agent_messages" (
  "id" uuid NOT NULL DEFAULT gen_random_uuid(),
  "team_id" uuid NOT NULL,
  "from_member_kind" varchar(16) NOT NULL,
  "from_member_id" varchar(128) NOT NULL,
  "to_member_kind" varchar(16) NOT NULL,
  "to_member_id" varchar(128) NOT NULL,
  "topic" varchar(128) NOT NULL DEFAULT '',
  "kind" varchar(16) NOT NULL DEFAULT 'message',
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "status" varchar(16) NOT NULL DEFAULT 'pending',
  "idempotency_key" varchar(128) NOT NULL,
  "attempts" integer NOT NULL DEFAULT 0,
  "hop_depth" integer NOT NULL DEFAULT 0,
  "last_error" text,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "delivered_at" timestamptz,
  PRIMARY KEY ("id", "created_at")
) PARTITION BY RANGE ("created_at");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'agent_messages_team_id_agent_teams_id_fk'
  ) THEN
    ALTER TABLE "agent_messages"
      ADD CONSTRAINT "agent_messages_team_id_agent_teams_id_fk"
      FOREIGN KEY ("team_id") REFERENCES "agent_teams"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_messages_status_check') THEN
    ALTER TABLE "agent_messages"
      ADD CONSTRAINT "agent_messages_status_check"
      CHECK ("status" IN ('pending', 'delivered', 'failed', 'dead'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_messages_kind_check') THEN
    ALTER TABLE "agent_messages"
      ADD CONSTRAINT "agent_messages_kind_check"
      CHECK ("kind" IN ('message', 'handoff', 'system'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_messages_member_kind_check') THEN
    ALTER TABLE "agent_messages"
      ADD CONSTRAINT "agent_messages_member_kind_check"
      CHECK (
        "from_member_kind" IN ('agent', 'human')
        AND "to_member_kind" IN ('agent', 'human')
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_messages_attempts_check') THEN
    ALTER TABLE "agent_messages"
      ADD CONSTRAINT "agent_messages_attempts_check" CHECK ("attempts" >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_messages_hop_depth_check') THEN
    ALTER TABLE "agent_messages"
      ADD CONSTRAINT "agent_messages_hop_depth_check" CHECK ("hop_depth" >= 0 AND "hop_depth" <= 3);
  END IF;
END $$;

-- 默认分区兜底：某天分区尚未建好时消息仍能落库，不丢消息
CREATE TABLE IF NOT EXISTS "agent_messages_default" PARTITION OF "agent_messages" DEFAULT;

CREATE INDEX IF NOT EXISTS "agent_messages_team_idem_idx"
  ON "agent_messages" ("team_id", "idempotency_key");
CREATE INDEX IF NOT EXISTS "agent_messages_status_idx"
  ON "agent_messages" ("status", "created_at");
CREATE INDEX IF NOT EXISTS "agent_messages_team_to_idx"
  ON "agent_messages" ("team_id", "to_member_kind", "to_member_id", "created_at");

-- 按 UTC 自然日创建分区（agent_messages_YYYYMMDD），已存在同名分区直接返回
CREATE OR REPLACE FUNCTION public.ensure_agent_messages_partition(p_day date)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_name text := 'agent_messages_' || to_char(p_day, 'YYYYMMDD');
  v_start timestamptz := (p_day::timestamp AT TIME ZONE 'UTC');
  v_end timestamptz := ((p_day + 1)::timestamp AT TIME ZONE 'UTC');
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = v_name AND n.nspname = 'public'
  ) THEN
    RETURN v_name;
  END IF;
  EXECUTE format(
    'CREATE TABLE %I PARTITION OF "agent_messages" FOR VALUES FROM (%L) TO (%L)',
    v_name, v_start, v_end
  );
  RETURN v_name;
END $fn$;
--> statement-breakpoint

-- 补齐「当前 UTC 自然日 + 未来 days_ahead 天（含过去 days_back 天）」的日分区，返回新建个数
CREATE OR REPLACE FUNCTION public.ensure_agent_messages_partitions(
  days_ahead integer DEFAULT 2,
  days_back integer DEFAULT 0
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_base date := (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date;
  v_day date;
  v_name text;
  i integer;
  v_created integer := 0;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_partitioned_table pt
    JOIN pg_class c ON c.oid = pt.partrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relname = 'agent_messages' AND n.nspname = 'public'
  ) THEN
    RAISE NOTICE 'ensure_agent_messages_partitions: agent_messages 非分区表, 跳过';
    RETURN 0;
  END IF;
  FOR i IN (-1 * days_back)..days_ahead LOOP
    v_day := v_base + i;
    v_name := 'agent_messages_' || to_char(v_day, 'YYYYMMDD');
    IF EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relname = v_name AND n.nspname = 'public'
    ) THEN
      CONTINUE;
    END IF;
    BEGIN
      PERFORM public.ensure_agent_messages_partition(v_day);
      v_created := v_created + 1;
    EXCEPTION WHEN OTHERS THEN
      -- 默认分区已有该范围数据时会拒绝挂新分区，只告警不阻断其它日期
      RAISE NOTICE 'ensure_agent_messages_partitions: 分区 % 创建失败(%), 跳过', v_name, SQLERRM;
    END;
  END LOOP;
  RETURN v_created;
END $fn$;
--> statement-breakpoint

-- 裁剪早于 keep_days 天的日分区（只动 agent_messages_YYYYMMDD 形态的子分区）
CREATE OR REPLACE FUNCTION public.prune_agent_messages_partitions(keep_days integer DEFAULT 90)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $fn$
DECLARE
  v_cutoff text := to_char((CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - keep_days, 'YYYYMMDD');
  r record;
  v_dropped integer := 0;
BEGIN
  FOR r IN
    SELECT child.relname AS name
    FROM pg_inherits i
    JOIN pg_class parent ON parent.oid = i.inhparent
    JOIN pg_class child ON child.oid = i.inhrelid
    JOIN pg_namespace n ON n.oid = child.relnamespace
    WHERE parent.relname = 'agent_messages'
      AND n.nspname = 'public'
      AND child.relname ~ '^agent_messages_[0-9]{8}$'
  LOOP
    IF substring(r.name from 16 for 8) < v_cutoff THEN
      EXECUTE format('DROP TABLE IF EXISTS %I', r.name);
      v_dropped := v_dropped + 1;
    END IF;
  END LOOP;
  RETURN v_dropped;
END $fn$;
--> statement-breakpoint

-- 部署即补齐当前日 + 未来 2 天分区（幂等）
SELECT public.ensure_agent_messages_partitions(2, 0);
