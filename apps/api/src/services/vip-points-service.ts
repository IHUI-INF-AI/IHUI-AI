// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, eq, sql } from 'drizzle-orm'
import { zhihuiValueTransactions, zhihuiValueAccounts, vipLevels, type Order } from '@ihui/database'
import { findMonetizationProduct } from '@ihui/shared'
import { db } from '../db/index.js'
import type { DbTx } from '../db/payment-queries.js'
import { earnPoints, spendPoints } from './points-service.js'
import { availableOf } from './daily-credits.js'

export interface VipPointsGrantInput {
  userId: string
  vipLevelId: string
  orderId: string
  orderNo: string
}

export interface VipPointsGrantResult {
  granted: number
  alreadyGranted: boolean
  pointsIncluded: number
  transactionId?: string
}

/**
 * 会员购买成功后按档位赠送点数。
 *
 * 幂等键 = `vip:<orderId>`，并在事务内取 `pg_advisory_xact_lock`：
 * 支付回调重放、主动查单、余额支付三条路径同时到达时，只有第一条会真正发点，
 * 后到者看到同一 referenceId 的 earn 流水后直接返回。不能只靠“先查再发”——
 * 两个回调都可能查到空集，随后各发一次，用户白拿双倍点数。
 */
export async function grantVipIncludedPoints(
  input: VipPointsGrantInput,
): Promise<VipPointsGrantResult> {
  const [level] = await db
    .select({
      levelName: vipLevels.levelName,
      pointsIncluded: sql<number>`COALESCE((${vipLevels.aiBudgetDefaults}->>'includedPoints')::int, 0)`,
    })
    .from(vipLevels)
    .where(eq(vipLevels.id, input.vipLevelId))
    .limit(1)

  const pointsIncluded = Math.max(0, Math.floor(Number(level?.pointsIncluded ?? 0)))
  if (!level || pointsIncluded <= 0) {
    return { granted: 0, alreadyGranted: false, pointsIncluded: 0 }
  }

  const referenceId = `vip:${input.orderId}`

  return db.transaction(async (tx) => {
    // 同一订单的发放串行化；hash 碰撞只会多等一会儿，不会多发。
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${referenceId}, 0))`)

    const [existing] = await tx
      .select({ id: zhihuiValueTransactions.id })
      .from(zhihuiValueTransactions)
      .where(
        and(
          eq(zhihuiValueTransactions.userId, input.userId),
          eq(zhihuiValueTransactions.type, 'earn'),
          eq(zhihuiValueTransactions.source, 'vip_grant'),
          eq(zhihuiValueTransactions.referenceId, referenceId),
        ),
      )
      .limit(1)

    if (existing) {
      return {
        granted: 0,
        alreadyGranted: true,
        pointsIncluded,
      }
    }

    const result = await earnPoints(
      input.userId,
      pointsIncluded,
      'vip_grant',
      `${level.levelName} 赠送点数（订单 ${input.orderNo}）`,
      referenceId,
      tx,
    )

    return {
      granted: pointsIncluded,
      alreadyGranted: false,
      pointsIncluded,
      transactionId: result.transaction.id,
    }
  })
}

export type CreditPurchaseOrder = Pick<
  Order,
  'id' | 'orderNo' | 'userId' | 'orderType' | 'productId'
>

/**
 * 算力包订单（orderType=10）支付成功后发放点数。
 *
 * 与会员赠点分开记账：source='credit_purchase'，幂等键 `credits:<orderId>`。
 * 调用方必须已持有该订单行锁（order-service 的 awardPointsAndEmitOutbox 内），
 * 保证支付回调重放/主动查单/管理员补单并发时只发一次。
 */
export async function grantPurchasedCreditPoints(
  order: CreditPurchaseOrder,
  tx: DbTx,
): Promise<{ granted: number; alreadyGranted: boolean; pointsIncluded: number }> {
  if (order.orderType !== 10 || !order.userId || !order.productId) {
    return { granted: 0, alreadyGranted: false, pointsIncluded: 0 }
  }
  const product = findMonetizationProduct(order.productId)
  const pointsIncluded = Math.max(0, Math.floor(Number(product?.pointsIncluded ?? 0)))
  if (!product || product.kind !== 'credits' || product.status !== 'active' || pointsIncluded <= 0) {
    return { granted: 0, alreadyGranted: false, pointsIncluded: 0 }
  }
  const referenceId = `credits:${order.id}`
  // 订单行锁之外再加一把同键 advisory lock：即使调用方忘了锁订单，重放也只会发一次。
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${referenceId}, 0))`)
  const [existing] = await tx
    .select({ id: zhihuiValueTransactions.id })
    .from(zhihuiValueTransactions)
    .where(
      and(
        eq(zhihuiValueTransactions.userId, order.userId),
        eq(zhihuiValueTransactions.type, 'earn'),
        eq(zhihuiValueTransactions.source, 'credit_purchase'),
        eq(zhihuiValueTransactions.referenceId, referenceId),
      ),
    )
    .limit(1)
  if (existing) return { granted: 0, alreadyGranted: true, pointsIncluded }

  await earnPoints(
    order.userId,
    pointsIncluded,
    'credit_purchase',
    `${product.name} 到账（订单 ${order.orderNo}）`,
    referenceId,
    tx,
  )
  return { granted: pointsIncluded, alreadyGranted: false, pointsIncluded }
}

/**
 * 算力包退款时扣回未消耗点数，口径与会员赠点退款一致：
 * 只扣当前可用余额，已消耗部分不追讨，不把余额打成负数。
 * 幂等键 `credits-revoke:<orderId>`；调用方必须在退款事务内执行。
 */
export async function revokePurchasedCreditPoints(
  input: { userId: string; orderId: string; orderNo: string },
  tx: DbTx,
): Promise<{ revoked: number; alreadyRevoked: boolean; grantAmount: number }> {
  const revokeReference = `credits-revoke:${input.orderId}`
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${revokeReference}, 0))`)

  const [grant] = await tx
    .select({ amountCents: zhihuiValueTransactions.amountCents })
    .from(zhihuiValueTransactions)
    .where(
      and(
        eq(zhihuiValueTransactions.userId, input.userId),
        eq(zhihuiValueTransactions.type, 'earn'),
        eq(zhihuiValueTransactions.source, 'credit_purchase'),
        eq(zhihuiValueTransactions.referenceId, `credits:${input.orderId}`),
      ),
    )
    .limit(1)
  const grantAmount = Math.max(0, Math.floor(Number(grant?.amountCents ?? 0)))
  if (grantAmount <= 0) return { revoked: 0, alreadyRevoked: false, grantAmount: 0 }

  const [existing] = await tx
    .select({ id: zhihuiValueTransactions.id })
    .from(zhihuiValueTransactions)
    .where(
      and(
        eq(zhihuiValueTransactions.userId, input.userId),
        eq(zhihuiValueTransactions.type, 'spend'),
        eq(zhihuiValueTransactions.source, 'credit_purchase_revoke'),
        eq(zhihuiValueTransactions.referenceId, revokeReference),
      ),
    )
    .limit(1)
  if (existing) return { revoked: 0, alreadyRevoked: true, grantAmount }

  const [balance] = await tx
    .select({
      points: zhihuiValueAccounts.balanceCents,
      dailyPoints: zhihuiValueAccounts.dailyCents,
      dailyPointsDate: zhihuiValueAccounts.dailyDate,
      reservedPoints: zhihuiValueAccounts.reservedCents,
    })
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, input.userId))
    .for('update')
    .limit(1)
  const available = balance ? availableOf(balance) : 0
  const amount = Math.min(grantAmount, available)
  if (amount <= 0) return { revoked: 0, alreadyRevoked: false, grantAmount }

  await spendPoints(
    input.userId,
    amount,
    'credit_purchase_revoke',
    `退款扣回算力包点数（订单 ${input.orderNo}）`,
    revokeReference,
    tx,
  )
  return { revoked: amount, alreadyRevoked: false, grantAmount }
}

/**
 * 退款时扣回该订单赠送的点数。
 *
 * 口径：只扣回「还能追回的部分」——用户已经消耗掉的点数不追讨、不把余额打成负数；
 * 可追回量 = min(原赠送量, 当前可用余额)。幂等键 = `vip-revoke:<orderId>`。
 * 调用方必须传入退款事务，保证「退卡 + 扣点 + 订单置 refunded」同生共死。
 */
export async function revokeVipIncludedPoints(
  input: { userId: string; orderId: string; orderNo: string },
  tx: DbTx,
): Promise<{ revoked: number; alreadyRevoked: boolean; grantAmount: number }> {
  const revokeReference = `vip-revoke:${input.orderId}`
  // 同一订单的退款扣点串行化；否则两个并发退款都可能在“查重”时看到空集，各扣一次。
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${revokeReference}, 0))`)

  const [grant] = await tx
    .select({ amountCents: zhihuiValueTransactions.amountCents })
    .from(zhihuiValueTransactions)
    .where(
      and(
        eq(zhihuiValueTransactions.userId, input.userId),
        eq(zhihuiValueTransactions.type, 'earn'),
        eq(zhihuiValueTransactions.source, 'vip_grant'),
        eq(zhihuiValueTransactions.referenceId, `vip:${input.orderId}`),
      ),
    )
    .limit(1)
  const grantAmount = Math.max(0, Math.floor(Number(grant?.amountCents ?? 0)))
  if (grantAmount <= 0) {
    return { revoked: 0, alreadyRevoked: false, grantAmount: 0 }
  }

  const [existing] = await tx
    .select({ id: zhihuiValueTransactions.id })
    .from(zhihuiValueTransactions)
    .where(
      and(
        eq(zhihuiValueTransactions.userId, input.userId),
        eq(zhihuiValueTransactions.type, 'spend'),
        eq(zhihuiValueTransactions.source, 'vip_grant_revoke'),
        eq(zhihuiValueTransactions.referenceId, revokeReference),
      ),
    )
    .limit(1)
  if (existing) {
    return { revoked: 0, alreadyRevoked: true, grantAmount }
  }

  // 行锁后再读可用余额，避免「退款扣点」与用户同时消费时扣到不存在的钱。
  const [balance] = await tx
    .select({
      points: zhihuiValueAccounts.balanceCents,
      dailyPoints: zhihuiValueAccounts.dailyCents,
      dailyPointsDate: zhihuiValueAccounts.dailyDate,
      reservedPoints: zhihuiValueAccounts.reservedCents,
    })
    .from(zhihuiValueAccounts)
    .where(eq(zhihuiValueAccounts.userId, input.userId))
    .for('update')
    .limit(1)
  const available = balance ? availableOf(balance) : 0
  const amount = Math.min(grantAmount, available)
  if (amount <= 0) {
    return { revoked: 0, alreadyRevoked: false, grantAmount }
  }

  await spendPoints(
    input.userId,
    amount,
    'vip_grant_revoke',
    `退款扣回赠送点数（订单 ${input.orderNo}）`,
    revokeReference,
    tx,
  )
  return { revoked: amount, alreadyRevoked: false, grantAmount }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
