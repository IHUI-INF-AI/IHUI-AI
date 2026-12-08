// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, desc, and, inArray } from 'drizzle-orm'
import { db } from './index.js'
import {
  referralBindings,
  referralCodes,
  referralCommissions,
  type ReferralBinding,
  type ReferralCommission,
} from '@ihui/database'
import {
  COMMISSION_MIN_PAYOUT_CENTS,
  COMMISSION_SETTLE_DAYS,
  DISTRIBUTION_COMMISSION_BPS,
  computeCommissionCents,
  computeSettleableCents,
  isCommissionMature,
  normalizeReferralCode,
  resolveReferralAttribution,
  type MonetizationProductKind,
} from '@ihui/shared'

/** 建立一条佣金台账。order_id 唯一，重复写入按「已存在即忽略」处理，天然幂等。 */
export interface CreateReferralCommissionInput {
  referrerUserId: string
  buyerUserId: string
  orderId?: string | null
  orderNo?: string | null
  productId?: string | null
  referrerCode?: string | null
  paidCents: number
  commissionCents: number
  commissionBps: number
}

export async function createReferralCommission(
  input: CreateReferralCommissionInput,
): Promise<ReferralCommission | null> {
  if (input.paidCents <= 0 || input.commissionCents <= 0) return null
  const rows = await db
    .insert(referralCommissions)
    .values({
      referrerUserId: input.referrerUserId,
      buyerUserId: input.buyerUserId,
      orderId: input.orderId ?? null,
      orderNo: input.orderNo ?? null,
      productId: input.productId ?? null,
      referrerCode: input.referrerCode ?? null,
      paidCents: input.paidCents,
      commissionCents: input.commissionCents,
      commissionBps: input.commissionBps,
      status: 'pending',
    })
    .onConflictDoNothing({ target: referralCommissions.orderId })
    .returning()
  return rows[0] ?? null
}

/** 某个推广人名下的佣金明细，按时间倒序。 */
export async function listReferralCommissions(
  referrerUserId: string,
  limit = 50,
): Promise<ReferralCommission[]> {
  return db
    .select()
    .from(referralCommissions)
    .where(eq(referralCommissions.referrerUserId, referrerUserId))
    .orderBy(desc(referralCommissions.createdAt))
    .limit(Math.min(Math.max(limit, 1), 200))
}

export interface CommissionSummary {
  pendingCents: number
  settledCents: number
  reversedCents: number
  pendingCount: number
  settledCount: number
  reversedCount: number
}

/** 佣金汇总：待结算、已结算、已冲销各自金额与笔数。 */
export async function summarizeReferralCommissions(
  referrerUserId: string,
): Promise<CommissionSummary> {
  const rows = await db
    .select({
      status: referralCommissions.status,
      commissionCents: referralCommissions.commissionCents,
    })
    .from(referralCommissions)
    .where(eq(referralCommissions.referrerUserId, referrerUserId))
  const summary: CommissionSummary = {
    pendingCents: 0,
    settledCents: 0,
    reversedCents: 0,
    pendingCount: 0,
    settledCount: 0,
    reversedCount: 0,
  }
  for (const row of rows) {
    if (row.status === 'settled') {
      summary.settledCents += row.commissionCents
      summary.settledCount += 1
    } else if (row.status === 'reversed') {
      summary.reversedCents += row.commissionCents
      summary.reversedCount += 1
    } else {
      summary.pendingCents += row.commissionCents
      summary.pendingCount += 1
    }
  }
  return summary
}

/** 结算指定台账：pending → settled。返回实际结算条数。 */
export async function settleReferralCommissions(ids: string[]): Promise<number> {
  if (ids.length === 0) return 0
  const rows = await db
    .update(referralCommissions)
    .set({ status: 'settled', settledAt: new Date() })
    .where(and(inArray(referralCommissions.id, ids), eq(referralCommissions.status, 'pending')))
    .returning()
  return rows.length
}

/** 登记推广人的推广码（幂等）：同一人只留一枚码，重复调用不报错。 */
export async function ensureReferralCode(code: string, referrerUserId: string): Promise<string> {
  await db
    .insert(referralCodes)
    .values({ code, referrerUserId })
    .onConflictDoNothing({ target: referralCodes.code })
  return code
}

/** 由推广码反查推广人，不存在或码不合法返回 null。 */
export async function findReferrerByCode(
  code: string,
): Promise<{ code: string; referrerUserId: string } | null> {
  const normalized = normalizeReferralCode(code)
  if (!normalized) return null
  const rows = await db
    .select({ code: referralCodes.code, referrerUserId: referralCodes.referrerUserId })
    .from(referralCodes)
    .where(eq(referralCodes.code, normalized))
    .limit(1)
  return rows[0] ?? null
}

/**
 * 下单时按推广码建立绑定。码不合法、推广人不存在、自绑一律返回 false，
 * 已绑定过的买家保持原归属，不会被后来的码抢走。
 */
export async function bindReferralByCode(params: {
  code: string
  buyerUserId: string
}): Promise<boolean> {
  const referrer = await findReferrerByCode(params.code)
  if (!referrer) return false
  return bindReferral({
    referrerUserId: referrer.referrerUserId,
    buyerUserId: params.buyerUserId,
    code: referrer.code,
  })
}

/** 订单退款时按订单号冲销佣金：pending → reversed，已结算的不动（需人工追回）。 */
export async function reverseReferralCommissionByOrderId(
  orderId: string,
  note?: string,
): Promise<boolean> {
  const rows = await db
    .update(referralCommissions)
    .set({ status: 'reversed', note: note ?? '订单退款冲销' })
    .where(
      and(eq(referralCommissions.orderId, orderId), eq(referralCommissions.status, 'pending')),
    )
    .returning()
  return rows.length > 0
}

/** 可结算视图：逐笔标注是否已过等待期，并给出合计（不足门槛时合计为 0）。 */
export interface SettleableView {
  rows: Array<ReferralCommission & { mature: boolean }>
  settleableCents: number
  thresholdCents: number
  settleDays: number
}

/**
 * 拉取某推广人的可结算视图。等待期与门槛口径住在共享层，这里只做取数与标注，
 * 不在 API 层重算任何判据。
 */
export async function getSettleableView(
  referrerUserId: string,
  now: Date = new Date(),
): Promise<SettleableView> {
  const list = await db
    .select()
    .from(referralCommissions)
    .where(
      and(eq(referralCommissions.referrerUserId, referrerUserId), eq(referralCommissions.status, 'pending')),
    )
    .orderBy(desc(referralCommissions.createdAt))
    .limit(200)
  const rows = list.map((row) => ({ ...row, mature: isCommissionMature(row.createdAt, now) }))
  return {
    rows,
    settleableCents: computeSettleableCents(
      list.map((row) => ({
        status: row.status,
        commissionCents: row.commissionCents,
        createdAt: row.createdAt,
      })),
      now,
    ),
    thresholdCents: COMMISSION_MIN_PAYOUT_CENTS,
    settleDays: COMMISSION_SETTLE_DAYS,
  }
}

/** 绑定推广关系：一个买家只绑一次，先到先得；自绑直接拒绝。 */
export async function bindReferral(params: {
  referrerUserId: string
  buyerUserId: string
  code: string
}): Promise<boolean> {
  if (!params.referrerUserId || params.referrerUserId === params.buyerUserId) return false
  const rows = await db
    .insert(referralBindings)
    .values({
      referrerUserId: params.referrerUserId,
      buyerUserId: params.buyerUserId,
      referrerCode: params.code,
    })
    .onConflictDoNothing({ target: referralBindings.buyerUserId })
    .returning()
  return rows.length > 0
}

/** 查某个买家的推广绑定，没有则返回 null。 */
export async function findReferralBinding(buyerUserId: string): Promise<ReferralBinding | null> {
  const rows = await db
    .select()
    .from(referralBindings)
    .where(eq(referralBindings.buyerUserId, buyerUserId))
    .limit(1)
  return rows[0] ?? null
}

/** 该买家此前是否产生过佣金记录（用来判定「是否首单」）。 */async function hasPriorCommission(buyerUserId: string): Promise<boolean> {
  const rows = await db
    .select({ id: referralCommissions.id })
    .from(referralCommissions)
    .where(eq(referralCommissions.buyerUserId, buyerUserId))
    .limit(1)
  return rows.length > 0
}

/**
 * 支付成功后按订单归因并写佣金。「首单」以该买家是否已有佣金记录为准，
 * 天然幂等：同一笔订单只可能写一条，重复调用不会多算。
 */
export async function attributeCommissionForOrder(input: {
  orderId: string
  orderNo?: string | null
  buyerUserId: string
  paidCents: number
  productId?: string | null
  kind: MonetizationProductKind
}): Promise<ReferralCommission | null> {
  if (input.paidCents <= 0) return null
  const binding = await findReferralBinding(input.buyerUserId)
  if (!binding) return null
  const verdict = resolveReferralAttribution({
    buyerUserId: input.buyerUserId,
    referrerUserId: binding.referrerUserId,
    code: binding.referrerCode,
    hasPriorPaidOrder: await hasPriorCommission(input.buyerUserId),
  })
  if (verdict !== 'attributed') return null
  const commissionCents = computeCommissionCents(input.paidCents, input.kind)
  if (commissionCents <= 0) return null
  return createReferralCommission({
    referrerUserId: binding.referrerUserId,
    buyerUserId: input.buyerUserId,
    orderId: input.orderId,
    orderNo: input.orderNo ?? null,
    productId: input.productId ?? null,
    referrerCode: binding.referrerCode,
    paidCents: input.paidCents,
    commissionCents,
    commissionBps: DISTRIBUTION_COMMISSION_BPS[input.kind] ?? 0,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
