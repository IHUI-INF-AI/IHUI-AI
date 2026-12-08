// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { eq, desc, and, inArray } from 'drizzle-orm'
import { db } from './index.js'
import { referralCommissions, type ReferralCommission } from '@ihui/database'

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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
