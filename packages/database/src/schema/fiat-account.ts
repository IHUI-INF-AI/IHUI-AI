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
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core'
import { users } from './users.js'

/**
 * 真钱账户（2026-12-19 立）。
 *
 * 与智汇值账户分账：真钱账户只记用户真实支付进来、可原路退回或按规则提现的法币余额；
 * 智汇值是站内消费余额，只能由用户在本账户主动按 1:1 手动兑换，兑换后不可撤回。
 *
 * 分来源口径：
 * - principalCents：充值本金，可原路退回；
 * - profitCents：佣金/经营收益，可按规则提现；
 * - giftCents：赠送/活动入账，不可提现，只能消费或兑换。
 * 恒等式：availableCents = principalCents + profitCents + giftCents。
 */
export const fiatAccounts = pgTable('fiat_accounts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  /** 可用余额（分），等于本金 + 收益 + 赠金。 */
  availableCents: integer('available_cents').default(0).notNull(),
  /** 提现申请冻结（分）。 */
  frozenCents: integer('frozen_cents').default(0).notNull(),
  /** 充值本金（分），可原路退回。 */
  principalCents: integer('principal_cents').default(0).notNull(),
  /** 收益（分），可提现。 */
  profitCents: integer('profit_cents').default(0).notNull(),
  /** 赠金（分），不可提现。 */
  giftCents: integer('gift_cents').default(0).notNull(),
  totalRechargedCents: integer('total_recharged_cents').default(0).notNull(),
  totalWithdrawnCents: integer('total_withdrawn_cents').default(0).notNull(),
  totalExchangedCents: integer('total_exchanged_cents').default(0).notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

/**
 * 真钱账户流水。
 * type: recharge / exchange / withdrawal / refund / income / gift / reversal / withdrawal_complete
 * source: recharge / exchange_zhihui / withdrawal_principal / withdrawal_profit /
 *   withdrawal_refund / commission / gift / admin_adjust / recharge_reversal / withdrawal_complete
 */
export const fiatTransactions = pgTable(
  'fiat_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    type: varchar('type', { length: 24 }).notNull(),
    source: varchar('source', { length: 32 }).notNull(),
    amountCents: integer('amount_cents').notNull(),
    principalDeltaCents: integer('principal_delta_cents').default(0).notNull(),
    profitDeltaCents: integer('profit_delta_cents').default(0).notNull(),
    giftDeltaCents: integer('gift_delta_cents').default(0).notNull(),
    balanceAfterCents: integer('balance_after_cents').notNull(),
    frozenAfterCents: integer('frozen_after_cents').default(0).notNull(),
    description: varchar('description', { length: 255 }),
    referenceId: varchar('reference_id', { length: 160 }),
    relatedOrderNo: varchar('related_order_no', { length: 64 }),
    operatorId: uuid('operator_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedAtIdx: index('ix_fiat_transactions_user_created_at').on(t.userId, t.createdAt),
    orderSourceUnique: uniqueIndex('ux_fiat_transactions_order_source')
      .on(t.relatedOrderNo, t.source)
      .where(sql`${t.relatedOrderNo} IS NOT NULL`),
    userSourceRefUnique: uniqueIndex('ux_fiat_transactions_user_source_ref')
      .on(t.userId, t.source, t.referenceId)
      .where(sql`${t.referenceId} IS NOT NULL`),
  }),
)

/**
 * 真钱提现申请。
 * source=principal：充值本金原路退回，必须关联一笔已支付的真钱充值订单；
 * source=profit：收益提现，打到已绑定的银行卡，由后台审核登记打款回单。
 * status: pending / approved / rejected / completed / failed
 */
export const fiatWithdrawals = pgTable(
  'fiat_withdrawals',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    withdrawalNo: varchar('withdrawal_no', { length: 40 }).notNull().unique(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    amountCents: integer('amount_cents').notNull(),
    feeCents: integer('fee_cents').default(0).notNull(),
    actualAmountCents: integer('actual_amount_cents').notNull(),
    source: varchar('source', { length: 16 }).notNull(),
    channel: varchar('channel', { length: 16 }).notNull(),
    rechargeOrderNo: varchar('recharge_order_no', { length: 64 }),
    paymentMethod: varchar('payment_method', { length: 32 }),
    bankCardId: varchar('bank_card_id', { length: 64 }),
    payoutAccount: varchar('payout_account', { length: 160 }),
    status: varchar('status', { length: 16 }).default('pending').notNull(),
    rejectReason: varchar('reject_reason', { length: 255 }),
    receiptNo: varchar('receipt_no', { length: 128 }),
    /** 打款/退款凭证：上传后的图片或文件地址（可选，仅后台与本人可见）。 */
    receiptVoucherUrl: varchar('receipt_voucher_url', { length: 512 }),
    reviewedBy: uuid('reviewed_by').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    completedBy: uuid('completed_by').references(() => users.id, { onDelete: 'set null' }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userCreatedAtIdx: index('ix_fiat_withdrawals_user_created_at').on(t.userId, t.createdAt),
    statusCreatedAtIdx: index('ix_fiat_withdrawals_status_created_at').on(t.status, t.createdAt),
    rechargeOrderIdx: index('ix_fiat_withdrawals_recharge_order').on(t.rechargeOrderNo),
  }),
)

/**
 * 真钱充值单级本金占用明细（2026-12-19 补）。
 * 只记「本金被什么业务占用」：兑换智汇值按最早充值单 FIFO 分摊；
 * 本金原路退回仍以 fiat_withdrawals 为准。口径：
 * 可原路退回 = 充值单金额 - 已申请/已退本金 - 兑换占用本金。
 */
export const fiatOrderPrincipalUsages = pgTable(
  'fiat_order_principal_usages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    orderNo: varchar('order_no', { length: 64 }).notNull(),
    source: varchar('source', { length: 16 }).notNull(),
    amountCents: integer('amount_cents').notNull(),
    referenceId: varchar('reference_id', { length: 64 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userOrderIdx: index('ix_fiat_order_principal_usages_user_order').on(t.userId, t.orderNo),
    refOrderSourceUq: uniqueIndex('ux_fiat_order_principal_usages_ref_order_source').on(
      t.referenceId,
      t.orderNo,
      t.source,
    ),
  }),
)

export type FiatAccount = typeof fiatAccounts.$inferSelect
export type NewFiatAccount = typeof fiatAccounts.$inferInsert
export type FiatTransaction = typeof fiatTransactions.$inferSelect
export type NewFiatTransaction = typeof fiatTransactions.$inferInsert
export type FiatWithdrawal = typeof fiatWithdrawals.$inferSelect
export type NewFiatWithdrawal = typeof fiatWithdrawals.$inferInsert
export type FiatOrderPrincipalUsage = typeof fiatOrderPrincipalUsages.$inferSelect
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
