-- 2026-11-30: notification_preferences 缺少 user_id 唯一约束，
-- 导致 PUT /api/notifications/preferences 的 ON CONFLICT (user_id) 在 PostgreSQL
-- 预校验阶段直接报 "there is no unique or exclusion constraint matching the ON CONFLICT specification"。
-- 本迁移补唯一索引；表当前为空，无历史重复行需要合并。
CREATE UNIQUE INDEX IF NOT EXISTS "uq_notification_preferences_user_id"
  ON "notification_preferences" USING btree ("user_id");
