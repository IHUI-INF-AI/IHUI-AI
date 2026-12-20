// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { pgTable, varchar, boolean, integer, timestamp, jsonb } from 'drizzle-orm/pg-core'

/**
 * 中转加密备份 / 多电脑同步 与 自动组隐藏（2026-12-21，对标 Magpie backup & sync / auto group）。
 *
 * - relay_backup_settings：单行（id='default'）保存远端存储类型与连接配置、自动备份周期、最近一次同步结果。
 *   口令（passphrase）只存于 config 内且 GET 接口永不回传明文。
 * - relay_hidden_auto_groups：被隐藏的 auto/<model> 自动组 slug；隐藏后列表不展示、请求按未知模型处理。
 */
export const relayBackupSettings = pgTable('relay_backup_settings', {
  id: varchar('id', { length: 32 }).primaryKey(),
  /** 远端存储类型：none | webdav | s3 | azure | github */
  provider: varchar('provider', { length: 16 }).default('none').notNull(),
  /** 连接配置（url/bucket/key/endpoint/token/passphrase 等，仅后端读写） */
  config: jsonb('config').default({}).notNull(),
  autoBackup: boolean('auto_backup').default(false).notNull(),
  /** 自动备份周期（分钟，默认 1440=每天） */
  intervalMinutes: integer('interval_minutes').default(1440).notNull(),
  lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
  /** ok | error | null */
  lastSyncStatus: varchar('last_sync_status', { length: 16 }),
  lastSyncMessage: varchar('last_sync_message', { length: 500 }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const relayHiddenAutoGroups = pgTable('relay_hidden_auto_groups', {
  slug: varchar('slug', { length: 200 }).primaryKey(),
  hiddenAt: timestamp('hidden_at', { withTimezone: true }).defaultNow().notNull(),
})

export type RelayBackupSettingsRow = typeof relayBackupSettings.$inferSelect
export type RelayHiddenAutoGroupRow = typeof relayHiddenAutoGroups.$inferSelect
