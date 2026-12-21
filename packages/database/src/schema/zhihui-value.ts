// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { sql } from 'drizzle-orm'
import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  date,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/**
 * 智汇值统一账户（2026-12-18 立）。
 *
 * 唯一真相源：取代历史遗留的 user_points（AI 积分）与 user_margins（钱包余额）两本账。
 * 单位：2026-12-21 起对外 1 元 = 100 智汇值；账内 1 单位整数即 1 智汇值（balanceCents 沿用旧列名，不再按人民币“分”/100 换算）。
 * 口径：1 元 = 100 分 = 100 智汇值分；旧积分 1 积分 = 1 分，旧钱包余额 1 = 1 分，合并即相加。
 */
export const zhihuiValueAccounts = pgTable('zhihui_value_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  /** 可用永久余额（分），允许为负：上游已发生、冻结不足时形成的欠费记在这里。 */
  balanceCents: integer('balance_cents').default(0).notNull(),
  /** 当日赠送剩余（分），跨日由每日赠送逻辑原子重置，旧余额不结转。 */
  dailyCents: integer('daily_cents').default(0).notNull(),
  /** dailyCents 所属业务日（Asia/Shanghai）。 */
  dailyDate: date('daily_date'),
  /** AI/媒体调用预扣占用（分）：可消费余额 = balanceCents + 当日 dailyCents − reservedCents。 */
  reservedCents: integer('reserved_cents').default(0).notNull(),
  /** 提现冻结（分）：仅佣金可提现，提现申请中冻结的部分。 */
  frozenCents: integer('frozen_cents').default(0).notNull(),
  totalEarnedCents: integer('total_earned_cents').default(0).notNull(),
  totalSpentCents: integer('total_spent_cents').default(0).notNull(),
  level: integer('level').default(1).notNull(),
  experience: integer('experience').default(0).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/**
 * 智汇值统一流水。
 * type: 'earn' | 'spend' | 'refund' | 'adjust' | 'expire' | 'transfer'（amountCents 正数入账、负数出账）。
 * source: 业务来源（recharge / commission / order_rebate / checkin / task / invite / vip_grant /
 *   daily_grant / llm_chat / ai_media / mall_redeem / wallet_consume / admin_adjust / withdraw 等）。
 * 幂等：AI 结算、媒体结算、商城兑换、订单入账各有一组部分唯一索引，重复回调不会二次记账。
 */
export const zhihuiValueTransactions = pgTable(
  'zhihui_value_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    type: varchar('type', { length: 16 }).notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    amountCents: integer('amount_cents').notNull(),
    balanceAfterCents: integer('balance_after_cents').notNull(),
    description: varchar('description', { length: 255 }),
    referenceId: varchar('reference_id', { length: 160 }),
    relatedOrderNo: varchar('related_order_no', { length: 64 }),
    operatorId: uuid('operator_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedAtIdx: index('ix_zhihui_value_transactions_user_created_at').on(
      t.userId,
      t.createdAt,
    ),
    // 同一订单同一来源只允许一条流水：拦截重复支付回调、重复入账。
    orderSourceUnique: uniqueIndex('ux_zhihui_value_transactions_order_source').on(
      t.relatedOrderNo,
      t.source,
    ),
    // 商城兑换并发兜底：同一用户同一兑换商品只允许一条兑换流水。
    redeemUserRefUnique: uniqueIndex('ux_zhihui_value_transactions_redeem_user_ref')
      .on(t.userId, t.referenceId)
      .where(sql`${t.source} = 'redeem' AND ${t.referenceId} IS NOT NULL`),
    // AI 用量结算并发兜底：同一用户 + source + reference_id 只允许一条 spend 流水。
    aiSettlementRefUnique: uniqueIndex('ux_zhihui_value_transactions_ai_settlement_ref')
      .on(t.userId, t.source, t.referenceId)
      .where(
        sql`${t.type} = 'spend' AND ${t.source} IN ('llm_chat', 'crew_llm', 'stock_analysis', 'ai_career_advice', 'agent_workflow_chat') AND ${t.referenceId} IS NOT NULL`,
      ),
    // 媒体生成结算并发兜底。
    mediaSettlementRefUnique: uniqueIndex('ux_zhihui_value_transactions_media_settlement_ref')
      .on(t.userId, t.source, t.referenceId)
      .where(
        sql`${t.type} = 'spend' AND ${t.source} = 'ai_media' AND ${t.referenceId} IS NOT NULL`,
      ),
  }),
)

/**
 * 智汇值预扣（hold）台账。
 * 一次 AI/媒体调用在开工前按最大可能用量冻结智汇值；结算时按真实用量扣费、差额释放。
 * 状态：held 冻结中（占用 accounts.reservedCents）；settled 已结算；released 主动释放；expired 到期释放。
 */
export const zhihuiValueHolds = pgTable(
  'zhihui_value_holds',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    referenceId: varchar('reference_id', { length: 160 }).notNull(),
    modelId: varchar('model_id', { length: 128 }),
    amountCents: integer('amount_cents').notNull(),
    pricingSnapshot: jsonb('pricing_snapshot'),
    status: varchar('status', { length: 16 }).default('held').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    settledAt: timestamp('settled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userRefIdx: index('ix_zhihui_value_holds_user_ref').on(t.userId, t.referenceId),
    activeUnique: uniqueIndex('ux_zhihui_value_holds_user_source_ref_active')
      .on(t.userId, t.source, t.referenceId)
      .where(sql`${t.status} = 'held'`),
    expiryIdx: index('ix_zhihui_value_holds_status_expiry').on(t.status, t.expiresAt),
  }),
)

export type ZhihuiValueAccount = typeof zhihuiValueAccounts.$inferSelect
export type NewZhihuiValueAccount = typeof zhihuiValueAccounts.$inferInsert
export type ZhihuiValueTransaction = typeof zhihuiValueTransactions.$inferSelect
export type NewZhihuiValueTransaction = typeof zhihuiValueTransactions.$inferInsert
export type ZhihuiValueHold = typeof zhihuiValueHolds.$inferSelect
export type NewZhihuiValueHold = typeof zhihuiValueHolds.$inferInsert
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
