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
  unique,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/**
 * 用户积分表。
 * 每个用户一行（user_id 唯一）。points 为当前可消费余额；
 * total_earned / total_spent 为累计获得/消费；experience 为经验值（仅 earn 增长，spend 不减）。
 */
export const userPoints = pgTable('user_points', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  points: integer('points').default(0).notNull(),
  /**
   * 已被 AI/媒体调用预扣、但尚未结算的积分。
   * 可消费余额 = points + daily_points - reserved_points。
   * 只由 points-service 的 reserve/release/settle 事务维护，禁止其它入口直接改。
   */
  reservedPoints: integer('reserved_points').default(0).notNull(),
  totalEarned: integer('total_earned').default(0).notNull(),
  totalSpent: integer('total_spent').default(0).notNull(),
  level: integer('level').default(1).notNull(),
  experience: integer('experience').default(0).notNull(),
  /**
   * 每日赠送额度（zcode 式“当天有效”）：
   * - daily_points 是今天还剩多少赠送额度；
   * - daily_points_date 是这份额度所属的业务日（Asia/Shanghai，见 utils/biz-day）。
   * 跨日首次访问由 services/daily-credits.ensureDailyCredit 原子重置，旧余额不结转。
   * 该额度不进 total_earned / experience（避免每日白送刷等级），
   * 发放与消耗只用流水 source='daily_grant' 与本表列留痕。
   */
  dailyPoints: integer('daily_points').default(0).notNull(),
  dailyPointsDate: date('daily_points_date'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/**
 * 积分流水表。
 * type: 'earn' | 'spend' | 'transfer'。amount 正数 earn/transfer 入账、负数 spend 出账。
 * balance_after 记录操作后余额；source 标识来源；reference_id 关联资源（如签到记录 id）。
 * 索引 ix_point_transactions_user_created_at 同时服务按日消耗聚合（credits-usage-service，
 * user_id 等值 + created_at 区间）与流水端点的 user_id + created_at 倒序分页；
 * 与迁移 20260927170000_point_transactions_user_created_idx.sql 同形（手写索引同步声明
 * 的先例见 chat.ts 的 ix_chat_messages_conversation）。
 */
export const pointTransactions = pgTable(
  'point_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    type: varchar('type', { length: 16 }).notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    amount: integer('amount').notNull(),
    balanceAfter: integer('balance_after').notNull(),
    description: varchar('description', { length: 255 }),
    referenceId: varchar('reference_id', { length: 160 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedAtIdx: index('ix_point_transactions_user_created_at').on(t.userId, t.createdAt),
    // F-334:旧积分兑换端点的并发兜底 —— 同一用户同一兑换商品(source='redeem',
    // reference_id='redeem:<itemId>')只允许一条 spend 流水。部分索引避免影响其他 source。
    redeemUserRefUnique: uniqueIndex('ux_point_transactions_redeem_user_ref')
      .on(t.userId, t.referenceId)
      .where(sql`${t.source} = 'redeem' AND ${t.referenceId} IS NOT NULL`),
    // 钱包→AI 积分兑换的并发兜底:同一用户同一幂等键只允许一条 transfer 流水。
    walletExchangeUserRefUnique: uniqueIndex('ux_point_transactions_wallet_exchange_user_ref')
      .on(t.userId, t.referenceId)
      .where(sql`${t.source} = 'wallet_exchange' AND ${t.referenceId} IS NOT NULL`),
    // AI 用量积分结算的并发兜底:同一用户 + source + reference_id 只允许一条 spend 流水。
    // 只覆盖带稳定 referenceId 的入口(callback / career / agent);crew/stock 无 ref,靠调用点天然单次。
    aiSettlementRefUnique: uniqueIndex('ux_point_transactions_ai_settlement_ref')
      .on(t.userId, t.source, t.referenceId)
      .where(
        sql`${t.type} = 'spend' AND ${t.source} IN ('llm_chat', 'crew_llm', 'stock_analysis', 'ai_career_advice', 'agent_workflow_chat') AND ${t.referenceId} IS NOT NULL`,
      ),
    // 媒体生成结算的并发兜底:同一用户 + ai_media + reference_id 只允许一条 spend 流水。
    // 与上面的 AI 结算索引分开,避免把媒体 source 塞进 LLM 口径后误伤其他 source。
    mediaSettlementRefUnique: uniqueIndex('ux_point_transactions_media_settlement_ref')
      .on(t.userId, t.source, t.referenceId)
      .where(
        sql`${t.type} = 'spend' AND ${t.source} = 'ai_media' AND ${t.referenceId} IS NOT NULL`,
      ),
  }),
)

/**
 * 积分预扣(hold)台账。
 *
 * 一次 AI/媒体调用在开工前按最大可能用量冻结积分；结算时按真实用量扣费，
 * 差额自动释放。这样并发请求不能靠“同一笔余额多次过预检”把平台成本转嫁出去。
 *
 * 状态:
 * - held     冻结中，占用 user_points.reserved_points；
 * - settled  已结算，冻结额已释放并转为正式 spend；
 * - released 主动释放(上游失败/用户取消)；
 * - expired  TTL 到期自动释放。
 *
 * 唯一键只约束 held，保证同一请求重试不会重复冻结；已释放后同一 referenceId
 * 仍可用于下一轮，但不会出现两条同时生效的 hold。
 */
export const pointHolds = pgTable(
  'point_holds',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    referenceId: varchar('reference_id', { length: 160 }).notNull(),
    modelId: varchar('model_id', { length: 128 }),
    amount: integer('amount').notNull(),
    /** 预扣时的费率/单位价快照;结算按它算,避免 15/60 分钟内调价影响在途请求。 */
    pricingSnapshot: jsonb('pricing_snapshot'),
    status: varchar('status', { length: 16 }).default('held').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    settledAt: timestamp('settled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userRefIdx: index('ix_point_holds_user_ref').on(t.userId, t.referenceId),
    activeUnique: uniqueIndex('ux_point_holds_user_source_ref_active')
      .on(t.userId, t.source, t.referenceId)
      .where(sql`${t.status} = 'held'`),
    expiryIdx: index('ix_point_holds_status_expiry').on(t.status, t.expiresAt),
  }),
)

/**
 * 签到记录表。
 * (user_id, sign_in_date) 联合唯一：同一用户同一天仅一条。
 * consecutive_days 连续签到天数；reward_points 奖励积分。
 */
export const signInRecords = pgTable(
  'sign_in_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    signInDate: date('sign_in_date').notNull(),
    consecutiveDays: integer('consecutive_days').default(1).notNull(),
    rewardPoints: integer('reward_points').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userDateUnique: unique().on(t.userId, t.signInDate),
  }),
)

/**
 * 等级定义表。
 * level 唯一。min_experience / max_experience 定义经验区间。
 * benefits 为等级权益（jsonb，结构由业务定义）。
 */
export const levels = pgTable('levels', {
  id: uuid('id').defaultRandom().primaryKey(),
  level: integer('level').notNull().unique(),
  name: varchar('name', { length: 64 }).notNull(),
  minExperience: integer('min_experience').notNull(),
  maxExperience: integer('max_experience').notNull(),
  icon: varchar('icon', { length: 512 }),
  benefits: jsonb('benefits').notNull().default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

/**
 * 签到规则配置表。
 * 定义签到奖励规则：连续天数阈值 + 奖励积分 + 额外奖励。
 */
export const signInRules = pgTable('sign_in_rules', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 128 }).notNull(),
  consecutiveDays: integer('consecutive_days').notNull(), // 连续签到天数阈值
  rewardPoints: integer('reward_points').notNull(), // 奖励积分
  extraReward: jsonb('extra_reward').default({}), // 额外奖励（如优惠券、勋章）
  status: integer('status').default(1).notNull(), // 1-启用 0-禁用
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export type UserPoints = typeof userPoints.$inferSelect
export type NewUserPoints = typeof userPoints.$inferInsert
export type PointTransaction = typeof pointTransactions.$inferSelect
export type NewPointTransaction = typeof pointTransactions.$inferInsert
export type SignInRecord = typeof signInRecords.$inferSelect
export type NewSignInRecord = typeof signInRecords.$inferInsert
export type Level = typeof levels.$inferSelect
export type NewLevel = typeof levels.$inferInsert
export type SignInRule = typeof signInRules.$inferSelect
export type NewSignInRule = typeof signInRules.$inferInsert
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
