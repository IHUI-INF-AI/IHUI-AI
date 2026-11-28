-- 移动端系统推送投递去重（2026-11-29）
--
-- 与 email_claimed_at / email_sent_at 同构：队列至少一次投递、通知行又可能被
-- 站内信/业务同步直写，只有 DB 条件更新能保证跨实例只弹一次系统通知。
-- 只加可空列，不回填历史；老通知 push_sent_at IS NULL 时首次投递即发送。
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS push_claimed_at timestamp with time zone;
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS push_sent_at timestamp with time zone;
