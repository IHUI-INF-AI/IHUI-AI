// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { pgTable, uuid, varchar, integer, timestamp, jsonb, index, uniqueIndex } from 'drizzle-orm/pg-core'
import { sql } from 'drizzle-orm'
import { users } from './users.js'
import { orders } from './billing.js'

/**
 * 佣金流水表。
 * 语义澄清（修正旧架构 user_id 语义混乱）：
 * - beneficiaryId = 获佣人（推荐人，佣金计入此账户，可空：用户删除时保留佣金凭证，beneficiaryId 置 NULL）
 * - invitedUserId = 下单人（被邀请人，产生订单的用户）
 * - orderId = 关联订单
 * type: 0=regular 1=vip 2=trader(祖父级) 3=skill market author share(技能市场作者分成)
 * status: 0=invalid 1=active
 * G10:补 updatedAt + updatedBy 字段(原表只有 createdAt,补齐后支持审计追溯)
 * G13:补 createdBy 字段(创建者审计,系统自动分佣时为 null)
 */
export const commissionFlows = pgTable(
  'commission_flows',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    beneficiaryId: uuid('beneficiary_id').references(() => users.id, { onDelete: 'set null' }),
    invitedUserId: uuid('invited_user_id').references(() => users.id, { onDelete: 'set null' }),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    amount: integer('amount').default(0).notNull(), // 佣金金额（分）
    token: integer('token').default(0).notNull(), // 赚取 token
    type: integer('type').default(0).notNull(),
    status: integer('status').default(1).notNull(),
    remark: varchar('remark', { length: 255 }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    beneficiaryIdx: index('commission_flows_beneficiary_idx').on(t.beneficiaryId),
    invitedIdx: index('commission_flows_invited_idx').on(t.invitedUserId),
    statusIdx: index('commission_flows_status_idx').on(t.status),
  }),
)

/**
 * 提现流水表。
 * status: 0=pending 1=processing 2=completed 3=failed
 * failureKind: rejected=审核驳回（仍停留 pending 阶段）;payout_failed=审批后渠道打款失败。用于区分同为 status=3 的两种终态。
 * method: wechat | alipay | bank
 * accountInfo: jsonb（微信/支付宝账号、银行卡号、姓名等）
 * userId 可空：用户删除时保留提现财务凭证，userId 置 NULL。
 * G10:补 updatedBy 字段(审计追溯,用户删除时 SET NULL)
 * G13:补 createdBy 字段(申请者审计,与 updatedBy 区分)
 */
export const withdrawalFlows = pgTable(
  'withdrawal_flows',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    amount: integer('amount').notNull(), // 实际到账金额（已扣手续费，分）
    fee: integer('fee').default(0).notNull(), // 手续费（分）
    originalAmount: integer('original_amount').notNull(), // 原始申请金额（分）
    status: integer('status').default(0).notNull(),
    method: varchar('method', { length: 16 }).notNull(),
    accountInfo: jsonb('account_info'),
    partnerTradeNo: varchar('partner_trade_no', { length: 64 }),
    paymentNo: varchar('payment_no', { length: 64 }),
    rejectReason: varchar('reject_reason', { length: 500 }),
    /** 终态细分:rejected=审核驳回;payout_failed=已审批后渠道打款失败。旧数据可能为空。 */
    failureKind: varchar('failure_kind', { length: 20 }),
    /** 审批后渠道打款失败的原因;审核驳回原因仍存 reject_reason,旧数据可能为空 */
    failureReason: varchar('failure_reason', { length: 500 }),
    failedAt: timestamp('failed_at', { withTimezone: true }),
    failedBy: uuid('failed_by').references(() => users.id, { onDelete: 'set null' }),
    /** 渠道实际退回的流水号/退款单号;打款失败登记时可选录入,便于财务对账 */
    returnReference: varchar('return_reference', { length: 64 }),
    processedAt: timestamp('processed_at', { withTimezone: true }),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    updatedBy: uuid('updated_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    userIdx: index('withdrawal_flows_user_idx').on(t.userId),
    statusIdx: index('withdrawal_flows_status_idx').on(t.status),
    // BUG-49:部分唯一索引(仅约束非空值),杜绝提现单号重复导致的对账回查命中多条/错行。
    // 应用层已用 `WD${Date.now()}-${randomUUID()}` 保证生成不碰撞,此索引为存储层兜底。
    partnerTradeNoUq: uniqueIndex('withdrawal_flows_partner_trade_no_uq')
      .on(t.partnerTradeNo)
      .where(sql`partner_trade_no IS NOT NULL`),
    // 线下出款回单号唯一：同一笔银行/渠道流水不能登记到两笔提现，防并发重复付款。
    paymentNoUq: uniqueIndex('withdrawal_flows_payment_no_uq')
      .on(t.paymentNo)
      .where(sql`payment_no IS NOT NULL`),
    // 渠道退回凭证号唯一：同一笔退回流水不能用来登记两笔提现失败，否则可能重复退款。
    returnReferenceUq: uniqueIndex('withdrawal_flows_return_reference_uq')
      .on(t.returnReference)
      .where(sql`return_reference IS NOT NULL`),
  }),
)

/**
 * 提现回单号跨单冲突审计表。
 *
 * 微信 SUCCESS 回调把 transfer_bill_no 写入 withdrawal_flows.payment_no，
 * 该列有跨单唯一索引。撞索引说明同一渠道回单号被两张提现单占用：
 * 回调必须 409 fail-closed，但事务已回滚，所以在事务外单独落一条冲突记录，
 * 让后台能看到 out_bill_no / 渠道回单号 / 已占用单，人工核对后再标记 resolved。
 */
export const withdrawalPaymentConflicts = pgTable(
  'withdrawal_payment_conflicts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    /** 冲突来源：wechat_payment_no=微信回单；manual_payment_no=手工完成回单；return_reference=退回凭证 */
    kind: varchar('kind', { length: 24 }).default('wechat_payment_no').notNull(),
    /** 本次回调的商户提现单号（withdrawal_flows.partner_trade_no） */
    outBillNo: varchar('out_bill_no', { length: 64 }).notNull(),
    /** 冲突的回单号：微信 transfer_bill_no、手工 payment_no 或退回凭证号 */
    transferBillNo: varchar('transfer_bill_no', { length: 64 }).notNull(),
    /** 已占用该回单号的提现单；对账时可直接回查 */
    ownerFlowId: uuid('owner_flow_id').references(() => withdrawalFlows.id, {
      onDelete: 'set null',
    }),
    ownerPartnerTradeNo: varchar('owner_partner_trade_no', { length: 64 }),
    /** open=待核对 resolved=已核对 */
    status: varchar('status', { length: 16 }).default('open').notNull(),
    /** 同一对 outBillNo + transferBillNo 重投的次数 */
    attemptCount: integer('attempt_count').default(1).notNull(),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
    /** 最近一次冲突的原始错误摘要，便于定位约束/数据库问题 */
    lastError: varchar('last_error', { length: 1000 }),
    /** 微信回调报文/后台操作快照，不含签名头 */
    payload: jsonb('payload'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedBy: uuid('resolved_by').references(() => users.id, { onDelete: 'set null' }),
    resolutionNote: varchar('resolution_note', { length: 200 }),
  },
  (t) => ({
    pairUq: uniqueIndex('withdrawal_payment_conflicts_pair_uq').on(
      t.transferBillNo,
      t.outBillNo,
    ),
    statusIdx: index('withdrawal_payment_conflicts_status_idx').on(t.status, t.lastSeenAt),
    ownerIdx: index('withdrawal_payment_conflicts_owner_idx').on(t.ownerFlowId),
  }),
)

/**
 * 分销比例配置表。
 * status: 0=stopped 1=active（同一时间仅一条 active）
 * 各 proportion 字段为百分比 0-100。
 */
export const identityProportions = pgTable('identity_proportions', {
  id: uuid('id').defaultRandom().primaryKey(),
  beginTime: timestamp('begin_time', { withTimezone: true }),
  endTime: timestamp('end_time', { withTimezone: true }),
  status: integer('status').default(0).notNull(),
  // 普通用户邀请奖励
  gift: integer('gift').default(0).notNull(),
  tokenProportion: integer('token_proportion').default(0).notNull(),
  // VIP 邀请奖励
  vipGift: integer('vip_gift').default(0).notNull(),
  routineProportion: integer('routine_proportion').default(0).notNull(), // VIP→常规订单 %
  vipProportion: integer('vip_proportion').default(0).notNull(), // VIP→VIP 订单 %
  // 操盘手邀请奖励
  traderProportion: integer('trader_proportion').default(0).notNull(),
  traderGift: integer('trader_gift').default(0).notNull(),
  traderRoutineProportion: integer('trader_routine_proportion').default(0).notNull(),
  traderVipProportion: integer('trader_vip_proportion').default(0).notNull(),
  traderTraderProportion: integer('trader_trader_proportion').default(0).notNull(),
  // 祖父级（操盘手的上级）
  grandRoutineProportion: integer('grand_routine_proportion').default(0).notNull(),
  grandVipProportion: integer('grand_vip_proportion').default(0).notNull(),
  grandTraderProportion: integer('grand_trader_proportion').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export type CommissionFlow = typeof commissionFlows.$inferSelect
export type NewCommissionFlow = typeof commissionFlows.$inferInsert
export type WithdrawalFlow = typeof withdrawalFlows.$inferSelect
export type NewWithdrawalFlow = typeof withdrawalFlows.$inferInsert
export type IdentityProportion = typeof identityProportions.$inferSelect
export type NewIdentityProportion = typeof identityProportions.$inferInsert
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
