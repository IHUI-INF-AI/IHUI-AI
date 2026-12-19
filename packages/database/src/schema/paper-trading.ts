// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/**
 * AI 模拟盘账户（2026-12-19 立）。
 *
 * 与真钱账户完全隔离：初始资金是虚拟演示资金（默认 100,000.00 模拟 USDT），
 * 不读取、不扣减、不结算任何真钱或智汇值余额；行情与成交均标注为模拟。
 * positionQtySats 以 1e-8 BTC 为最小单位，现金以“分”为单位。
 */
export const paperTradingAccounts = pgTable('paper_trading_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  initialCapitalCents: integer('initial_capital_cents').default(10000000).notNull(),
  cashCents: integer('cash_cents').default(10000000).notNull(),
  positionQtySats: integer('position_qty_sats').default(0).notNull(),
  avgCostCents: integer('avg_cost_cents').default(0).notNull(),
  realizedPnlCents: integer('realized_pnl_cents').default(0).notNull(),
  feeCents: integer('fee_cents').default(0).notNull(),
  autoEnabled: boolean('auto_enabled').default(false).notNull(),
  runCount: integer('run_count').default(0).notNull(),
  lastRunAt: timestamp('last_run_at', { withTimezone: true }),
  lastPriceCents: integer('last_price_cents').default(0).notNull(),
  lastSignal: varchar('last_signal', { length: 16 }),
  lastSignalReason: varchar('last_signal_reason', { length: 255 }),
  /** 模拟行情最近价格序列（分），用于计算均线与展示走势。 */
  priceHistory: jsonb('price_history').$type<number[]>().default([]).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const paperTradingOrders = pgTable(
  'paper_trading_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    accountId: uuid('account_id')
      .references(() => paperTradingAccounts.id, { onDelete: 'cascade' })
      .notNull(),
    side: varchar('side', { length: 8 }).notNull(),
    qtySats: integer('qty_sats').notNull(),
    priceCents: integer('price_cents').notNull(),
    amountCents: integer('amount_cents').notNull(),
    feeCents: integer('fee_cents').default(0).notNull(),
    pnlCents: integer('pnl_cents').default(0).notNull(),
    signal: varchar('signal', { length: 16 }).notNull(),
    reason: varchar('reason', { length: 255 }),
    priceSource: varchar('price_source', { length: 16 }).default('simulated').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedAtIdx: index('ix_paper_trading_orders_user_created_at').on(t.userId, t.createdAt),
    accountCreatedAtIdx: index('ix_paper_trading_orders_account_created_at').on(
      t.accountId,
      t.createdAt,
    ),
  }),
)

/** 每次策略运行留痕（含不成交的观望轮），便于用户回看 AI 每轮判断。 */
export const paperTradingRuns = pgTable(
  'paper_trading_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    accountId: uuid('account_id')
      .references(() => paperTradingAccounts.id, { onDelete: 'cascade' })
      .notNull(),
    priceCents: integer('price_cents').notNull(),
    signal: varchar('signal', { length: 16 }).notNull(),
    reason: varchar('reason', { length: 255 }),
    equityCents: integer('equity_cents').notNull(),
    cashCents: integer('cash_cents').notNull(),
    positionQtySats: integer('position_qty_sats').notNull(),
    auto: boolean('auto').default(false).notNull(),
    priceSource: varchar('price_source', { length: 16 }).default('simulated').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedAtIdx: index('ix_paper_trading_runs_user_created_at').on(t.userId, t.createdAt),
    accountCreatedAtIdx: index('ix_paper_trading_runs_account_created_at').on(
      t.accountId,
      t.createdAt,
    ),
  }),
)

export type PaperTradingAccount = typeof paperTradingAccounts.$inferSelect
export type NewPaperTradingAccount = typeof paperTradingAccounts.$inferInsert
export type PaperTradingOrder = typeof paperTradingOrders.$inferSelect
export type NewPaperTradingOrder = typeof paperTradingOrders.$inferInsert
export type PaperTradingRun = typeof paperTradingRuns.$inferSelect
export type NewPaperTradingRun = typeof paperTradingRuns.$inferInsert
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
