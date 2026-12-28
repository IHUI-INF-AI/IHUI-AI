-- © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
-- Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
-- [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

-- 生成式应用平台 V1：项目、版本、集合、记录、权限、任务、资产、通知、广场、代码块、外网确认。

-- ---------------------------------------------------------------------------
-- 1) 核心表
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "gen_apps" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "owner_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "slug" varchar(128) NOT NULL,
  "short_code" varchar(16) NOT NULL,
  "name" varchar(128) NOT NULL,
  "description" text,
  "icon" varchar(512),
  "cover" varchar(512),
  "status" varchar(16) NOT NULL DEFAULT 'draft',
  "spec" jsonb NOT NULL,
  "published_spec" jsonb,
  "version" integer NOT NULL DEFAULT 0,
  "published_version" integer NOT NULL DEFAULT 0,
  "page_count" integer NOT NULL DEFAULT 0,
  "collection_count" integer NOT NULL DEFAULT 0,
  "listed" boolean NOT NULL DEFAULT false,
  "category" varchar(64),
  "tags" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "ai_config" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "published_at" timestamptz,
  "deleted_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_apps_tenant_slug_unique"
  ON "gen_apps" ("tenant_id", "slug");
CREATE UNIQUE INDEX IF NOT EXISTS "gen_apps_short_code_unique"
  ON "gen_apps" ("short_code");
CREATE INDEX IF NOT EXISTS "gen_apps_tenant_status_idx"
  ON "gen_apps" ("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "gen_apps_owner_idx"
  ON "gen_apps" ("owner_id");
CREATE INDEX IF NOT EXISTS "gen_apps_listed_idx"
  ON "gen_apps" ("listed", "status");

CREATE TABLE IF NOT EXISTS "gen_app_versions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "version" integer NOT NULL,
  "spec" jsonb NOT NULL,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_versions_app_version_unique"
  ON "gen_app_versions" ("app_id", "version");
CREATE INDEX IF NOT EXISTS "gen_app_versions_app_created_idx"
  ON "gen_app_versions" ("app_id", "created_at");

CREATE TABLE IF NOT EXISTS "gen_app_collections" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "key" varchar(64) NOT NULL,
  "name" varchar(100) NOT NULL,
  "description" text,
  "schema" jsonb NOT NULL,
  "indexes" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "version" integer NOT NULL DEFAULT 1,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_collections_app_key_unique"
  ON "gen_app_collections" ("app_id", "key");
CREATE INDEX IF NOT EXISTS "gen_app_collections_app_idx"
  ON "gen_app_collections" ("app_id");

CREATE TABLE IF NOT EXISTS "gen_app_records" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "collection_id" uuid NOT NULL REFERENCES "gen_app_collections"("id") ON DELETE CASCADE,
  "submitter_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "status" varchar(16) NOT NULL DEFAULT 'pending',
  "data" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "phone_normalized" varchar(32),
  "review_reason" text,
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "reviewed_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gen_app_records_app_coll_status_idx"
  ON "gen_app_records" ("app_id", "collection_id", "status");
CREATE INDEX IF NOT EXISTS "gen_app_records_app_coll_submitter_idx"
  ON "gen_app_records" ("app_id", "collection_id", "submitter_id");
CREATE INDEX IF NOT EXISTS "gen_app_records_phone_idx"
  ON "gen_app_records" ("app_id", "phone_normalized");
CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_records_phone_unique"
  ON "gen_app_records" ("app_id", "collection_id", "phone_normalized");
CREATE INDEX IF NOT EXISTS "gen_app_records_created_idx"
  ON "gen_app_records" ("app_id", "created_at");

CREATE TABLE IF NOT EXISTS "gen_app_record_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "record_id" uuid NOT NULL REFERENCES "gen_app_records"("id") ON DELETE CASCADE,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "type" varchar(64) NOT NULL,
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gen_app_record_events_record_idx"
  ON "gen_app_record_events" ("record_id", "created_at");
CREATE INDEX IF NOT EXISTS "gen_app_record_events_app_idx"
  ON "gen_app_record_events" ("app_id", "created_at");

CREATE TABLE IF NOT EXISTS "gen_app_permissions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" varchar(16) NOT NULL DEFAULT 'visitor',
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_permissions_app_user_unique"
  ON "gen_app_permissions" ("app_id", "user_id");
CREATE INDEX IF NOT EXISTS "gen_app_permissions_user_idx"
  ON "gen_app_permissions" ("user_id");

CREATE TABLE IF NOT EXISTS "gen_app_jobs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "type" varchar(32) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'queued',
  "payload" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "result" jsonb,
  "progress" integer NOT NULL DEFAULT 0,
  "error" text,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "started_at" timestamptz,
  "finished_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gen_app_jobs_app_created_idx"
  ON "gen_app_jobs" ("app_id", "created_at");
CREATE INDEX IF NOT EXISTS "gen_app_jobs_status_idx"
  ON "gen_app_jobs" ("status");

CREATE TABLE IF NOT EXISTS "gen_app_assets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "uploader_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "storage_key" varchar(512) NOT NULL,
  "mime" varchar(128) NOT NULL,
  "size_bytes" integer NOT NULL DEFAULT 0,
  "sha256" varchar(64),
  "scan_status" varchar(16) NOT NULL DEFAULT 'pending',
  "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gen_app_assets_app_created_idx"
  ON "gen_app_assets" ("app_id", "created_at");
CREATE INDEX IF NOT EXISTS "gen_app_assets_scan_idx"
  ON "gen_app_assets" ("scan_status");

CREATE TABLE IF NOT EXISTS "gen_app_notify_configs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "role" varchar(16) NOT NULL,
  "channel" varchar(16) NOT NULL,
  "enabled" boolean NOT NULL DEFAULT true,
  "config" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_notify_configs_app_role_channel_unique"
  ON "gen_app_notify_configs" ("app_id", "role", "channel");
CREATE INDEX IF NOT EXISTS "gen_app_notify_configs_app_idx"
  ON "gen_app_notify_configs" ("app_id");

CREATE TABLE IF NOT EXISTS "gen_app_square_meta" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "category" varchar(64),
  "summary" text,
  "cover" varchar(512),
  "tags" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "listed" boolean NOT NULL DEFAULT false,
  "rank_score" integer NOT NULL DEFAULT 0,
  "views_count" integer NOT NULL DEFAULT 0,
  "favorites_count" integer NOT NULL DEFAULT 0,
  "submissions_count" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_square_meta_app_unique"
  ON "gen_app_square_meta" ("app_id");
CREATE INDEX IF NOT EXISTS "gen_app_square_meta_listed_rank_idx"
  ON "gen_app_square_meta" ("listed", "rank_score");
CREATE INDEX IF NOT EXISTS "gen_app_square_meta_category_idx"
  ON "gen_app_square_meta" ("category");

CREATE TABLE IF NOT EXISTS "gen_app_code_blocks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "block_id" varchar(64) NOT NULL,
  "kind" varchar(16) NOT NULL,
  "source" text NOT NULL,
  "source_hash" varchar(64) NOT NULL,
  "compiled_key" varchar(512),
  "compiled_code" text,
  "manifest" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "check_status" varchar(16) NOT NULL DEFAULT 'pending',
  "check_result" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "signature" varchar(128),
  "created_at" timestamptz NOT NULL DEFAULT now(),
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_code_blocks_app_block_unique"
  ON "gen_app_code_blocks" ("app_id", "block_id");
CREATE INDEX IF NOT EXISTS "gen_app_code_blocks_app_idx"
  ON "gen_app_code_blocks" ("app_id");
ALTER TABLE "gen_app_code_blocks"
  ADD COLUMN IF NOT EXISTS "compiled_code" text;

CREATE TABLE IF NOT EXISTS "gen_app_external_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "block_id" varchar(64) NOT NULL,
  "requester_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "url" text NOT NULL,
  "method" varchar(8) NOT NULL DEFAULT 'GET',
  "status" varchar(16) NOT NULL DEFAULT 'pending',
  "decided_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "decided_at" timestamptz,
  "expires_at" timestamptz NOT NULL,
  "response_meta" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gen_app_external_requests_app_status_idx"
  ON "gen_app_external_requests" ("app_id", "status");
CREATE INDEX IF NOT EXISTS "gen_app_external_requests_expires_idx"
  ON "gen_app_external_requests" ("expires_at");

CREATE TABLE IF NOT EXISTS "gen_app_favorites" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "gen_app_favorites_app_user_unique"
  ON "gen_app_favorites" ("app_id", "user_id");
CREATE INDEX IF NOT EXISTS "gen_app_favorites_user_created_idx"
  ON "gen_app_favorites" ("user_id", "created_at");

CREATE TABLE IF NOT EXISTS "gen_app_notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "app_id" uuid NOT NULL REFERENCES "gen_apps"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "type" varchar(32) NOT NULL,
  "title" varchar(200) NOT NULL,
  "body" text NOT NULL,
  "resource_id" varchar(128),
  "read_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "gen_app_notifications_user_read_idx"
  ON "gen_app_notifications" ("user_id", "read_at", "created_at");
CREATE INDEX IF NOT EXISTS "gen_app_notifications_app_idx"
  ON "gen_app_notifications" ("app_id", "created_at");

-- ---------------------------------------------------------------------------
-- 2) RLS：所有 gen_app 表按 tenant_id 隔离；bypass 仅白名单后台任务使用
-- ---------------------------------------------------------------------------

ALTER TABLE "gen_apps" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "gen_apps" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "gen_apps_tenant_select" ON "gen_apps";
CREATE POLICY "gen_apps_tenant_select" ON "gen_apps" FOR SELECT TO PUBLIC
  USING ("tenant_id"::text = current_setting('app.tenant_id', true) OR current_setting('app.bypass_rls', true) = 'true');
DROP POLICY IF EXISTS "gen_apps_tenant_insert" ON "gen_apps";
CREATE POLICY "gen_apps_tenant_insert" ON "gen_apps" FOR INSERT TO PUBLIC
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true) OR current_setting('app.bypass_rls', true) = 'true');
DROP POLICY IF EXISTS "gen_apps_tenant_update" ON "gen_apps";
CREATE POLICY "gen_apps_tenant_update" ON "gen_apps" FOR UPDATE TO PUBLIC
  USING ("tenant_id"::text = current_setting('app.tenant_id', true) OR current_setting('app.bypass_rls', true) = 'true')
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true) OR current_setting('app.bypass_rls', true) = 'true');
DROP POLICY IF EXISTS "gen_apps_tenant_delete" ON "gen_apps";
CREATE POLICY "gen_apps_tenant_delete" ON "gen_apps" FOR DELETE TO PUBLIC
  USING ("tenant_id"::text = current_setting('app.tenant_id', true) OR current_setting('app.bypass_rls', true) = 'true');

DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'gen_app_versions',
    'gen_app_collections',
    'gen_app_records',
    'gen_app_record_events',
    'gen_app_permissions',
    'gen_app_jobs',
    'gen_app_assets',
    'gen_app_notify_configs',
    'gen_app_square_meta',
    'gen_app_code_blocks',
    'gen_app_external_requests',
    'gen_app_favorites',
    'gen_app_notifications'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_select', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO PUBLIC USING ("tenant_id"::text = current_setting(''app.tenant_id'', true) OR current_setting(''app.bypass_rls'', true) = ''true'')',
      tbl || '_tenant_select', tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_insert', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO PUBLIC WITH CHECK ("tenant_id"::text = current_setting(''app.tenant_id'', true) OR current_setting(''app.bypass_rls'', true) = ''true'')',
      tbl || '_tenant_insert', tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_update', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE TO PUBLIC USING ("tenant_id"::text = current_setting(''app.tenant_id'', true) OR current_setting(''app.bypass_rls'', true) = ''true'') WITH CHECK ("tenant_id"::text = current_setting(''app.tenant_id'', true) OR current_setting(''app.bypass_rls'', true) = ''true'')',
      tbl || '_tenant_update', tbl
    );
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_delete', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR DELETE TO PUBLIC USING ("tenant_id"::text = current_setting(''app.tenant_id'', true) OR current_setting(''app.bypass_rls'', true) = ''true'')',
      tbl || '_tenant_delete', tbl
    );
  END LOOP;
END $$;
-- ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
