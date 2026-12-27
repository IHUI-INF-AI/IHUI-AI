import { pgTable, uuid, date, integer, bigint, numeric, timestamp, index, unique } from 'drizzle-orm/pg-core';
import { aiRelayKeyPool } from './ai-relay.js';


/**
 * 渠道按日用量统计 (ai_relay_channel_daily_usage)。
 *
 * 由 apps/api/src/services/channel-quota-service.ts 以 raw SQL 读写,
 * 此处补 TS schema 定义以消除 check-db-schema-drift 的 dead migration 告警
 * (与 ab-tests.ts 同一先例:保持 packages/database 单一数据源的表名一致性)。
 * migration: 20260801010050_add_channel_quota_fields.sql
 */
export const aiRelayChannelDailyUsage = pgTable(
  'ai_relay_channel_daily_usage',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** 关联 ai_relay_key_pool.id(级联删除) */
    keyPoolId: uuid('key_pool_id')
      .notNull()
      .references(() => aiRelayKeyPool.id, { onDelete: 'cascade' }),
    /** 统计日期(UTC date,按日聚合) */
    usageDate: date('usage_date').notNull().defaultNow(),
    /** 当日调用次数(含错误) */
    callCount: integer('call_count').default(0),
    /** 当日累计 token 数 */
    totalTokens: bigint('total_tokens', { mode: 'number' }).default(0),
    /** 当日累计成本(分) */
    totalCostCents: numeric('total_cost_cents', {
      precision: 18,
      scale: 6,
      mode: 'number',
    }).default(0),
    /** 当日错误次数 */
    errorCount: integer('error_count').default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
  },
  (t) => ({
    uniqueKeyDate: unique('ai_relay_channel_daily_usage_key_pool_id_usage_date_unique').on(
      t.keyPoolId,
      t.usageDate,
    ),
    dateIdx: index('idx_channel_daily_usage_date').on(t.usageDate),
    keyIdx: index('idx_channel_daily_usage_key').on(t.keyPoolId),
  }),
)

export type AiRelayChannelDailyUsage = typeof aiRelayChannelDailyUsage.$inferSelect
export type NewAiRelayChannelDailyUsage = typeof aiRelayChannelDailyUsage.$inferInsert