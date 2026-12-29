// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterEach } from 'vitest'
import { randomUUID } from 'node:crypto'
import { and, eq, sql } from 'drizzle-orm'
import { db } from '../src/db/index.js'
import { orders, zhihuiValueTransactions as pointTransactions, zhihuiValueAccounts as userPoints, userVips, users, vipLevels } from '@ihui/database'
import { activateOrderSubscription } from '../src/services/order-service.js'
import { revokeOrderEntitlements } from '../src/services/order-entitlement-revoke.js'
import { revokeVipIncludedPoints } from '../src/services/vip-points-service.js'
import { spendPoints } from '../src/services/points-service.js'

const createdUserIds: string[] = []
const createdLevelIds: string[] = []
const createdOrderIds: string[] = []

async function createFixture(phone: string, includedPoints: number) {
  const [user] = await db.insert(users).values({ phone }).returning()
  if (!user) throw new Error('创建测试用户失败')
  createdUserIds.push(user.id)

  const [level] = await db
    .insert(vipLevels)
    .values({
      levelName: `激活链路测试-${phone}`,
      levelValue: 1,
      price: 6900,
      durationDays: 30,
      benefits: ['exclusiveModel'],
      aiBudgetDefaults: {
        dailyTokenLimit: 100_000,
        monthlyTokenLimit: 2_000_000,
        dailyCostLimit: '1',
        monthlyCostLimit: '20',
        includedPoints,
      },
    })
    .returning()
  if (!level) throw new Error('创建测试档位失败')
  createdLevelIds.push(level.id)

  const [order] = await db
    .insert(orders)
    .values({
      orderNo: `TEST-VIP-ACTIVATE-${randomUUID()}`,
      userId: user.id,
      amount: 6900,
      status: 'paid',
      paymentMethod: 'test',
      orderType: 2,
      productId: level.id,
      quantity: 1,
      paidAt: new Date(),
    })
    .returning()
  if (!order) throw new Error('创建测试订单失败')
  createdOrderIds.push(order.id)
  return { user, level, order }
}

afterEach(async () => {
  for (const orderId of createdOrderIds.splice(0)) {
    await db.delete(orders).where(eq(orders.id, orderId))
  }
  for (const userId of createdUserIds.splice(0)) {
    await db.delete(users).where(eq(users.id, userId))
  }
  for (const levelId of createdLevelIds.splice(0)) {
    await db.delete(vipLevels).where(eq(vipLevels.id, levelId))
  }
})

describe('activateOrderSubscription — VIP 发卡 + 发点', () => {
  it('支付成功后发卡并发点，重放不重复', async () => {
    const { user, level, order } = await createFixture('13900000201', 3000)

    await activateOrderSubscription(order)

    const vips = await db
      .select()
      .from(userVips)
      .where(and(eq(userVips.userId, user.id), eq(userVips.orderId, order.id)))
    expect(vips).toHaveLength(1)
    expect(vips[0]?.vipLevelId).toBe(level.id)

    const grants = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant'),
          eq(pointTransactions.referenceId, `vip:${order.id}`),
        ),
      )
    expect(grants).toHaveLength(1)
    expect(grants[0]?.amountCents).toBe(3000)

    // 支付回调重放：同一订单再次激活，不得再发一张卡或再发一次点。
    await activateOrderSubscription(order)
    const vipsAfterReplay = await db
      .select()
      .from(userVips)
      .where(and(eq(userVips.userId, user.id), eq(userVips.orderId, order.id)))
    expect(vipsAfterReplay).toHaveLength(1)
    const grantsAfterReplay = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant'),
          eq(pointTransactions.referenceId, `vip:${order.id}`),
        ),
      )
    expect(grantsAfterReplay).toHaveLength(1)
  })

  it('退款扣回未消耗赠点，已消耗部分不追讨，重复退款不二次扣', async () => {
    const { user, order } = await createFixture('13900000202', 3000)
    await activateOrderSubscription(order)

    // 模拟用户已经消耗 500 点；账户里可能还有平台每日赠送额度，按退款前真实可用余额断言。
    await db.transaction(async (tx) => {
      await spendPoints(user.id, 500, 'test_spend', '测试消耗', `test:${order.id}`, tx)
    })
    const [beforeRefund] = await db
      .select({
        available: sql<number>`${userPoints.balanceCents} + ${userPoints.dailyCents} - ${userPoints.reservedCents}`,
      })
      .from(userPoints)
      .where(eq(userPoints.userId, user.id))
      .limit(1)
    const expectedRevoked = Math.max(0, Math.floor(Number(beforeRefund?.available ?? 0)))
    expect(expectedRevoked).toBeGreaterThan(0)
    expect(expectedRevoked).toBeLessThan(3000)

    const first = await db.transaction(async (tx) => {
      await revokeOrderEntitlements(order, tx)
      return revokeVipIncludedPoints(
        { userId: user.id, orderId: order.id, orderNo: order.orderNo },
        tx,
      )
    })
    expect(first.revoked).toBe(expectedRevoked)

    const revokeRows = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant_revoke'),
          eq(pointTransactions.referenceId, `vip-revoke:${order.id}`),
        ),
      )
    expect(revokeRows).toHaveLength(1)
    expect(revokeRows[0]?.amountCents).toBe(-expectedRevoked)

    const [balance] = await db
      .select({ points: userPoints.balanceCents, daily: userPoints.dailyCents })
      .from(userPoints)
      .where(eq(userPoints.userId, user.id))
      .limit(1)
    expect(Number(balance?.points) + Number(balance?.daily)).toBe(0)

    // 重复退款：同一订单的扣点流水已存在，不得再扣。
    const second = await db.transaction(async (tx) => {
      await revokeOrderEntitlements(order, tx)
      return revokeVipIncludedPoints(
        { userId: user.id, orderId: order.id, orderNo: order.orderNo },
        tx,
      )
    })
    expect(second.revoked).toBe(0)
    const revokeRowsAfter = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant_revoke'),
          eq(pointTransactions.referenceId, `vip-revoke:${order.id}`),
        ),
      )
    expect(revokeRowsAfter).toHaveLength(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
