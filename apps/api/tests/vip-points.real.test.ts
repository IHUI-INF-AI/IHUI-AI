// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, afterEach } from 'vitest'
import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import { db } from '../src/db/index.js'
import { zhihuiValueTransactions as pointTransactions, users, vipLevels } from '@ihui/database'
import {
  grantVipIncludedPoints,
  revokeVipIncludedPoints,
} from '../src/services/vip-points-service.js'

const createdUserIds: string[] = []
const createdLevelIds: string[] = []

async function createFixture(phone: string, includedPoints: number) {
  const [user] = await db.insert(users).values({ phone }).returning()
  if (!user) throw new Error('创建测试用户失败')
  createdUserIds.push(user.id)

  const [level] = await db
    .insert(vipLevels)
    .values({
      levelName: `赠点测试-${phone}`,
      levelValue: 1,
      price: 6900,
      durationDays: 30,
      benefits: [],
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
  return { user, level }
}

afterEach(async () => {
  for (const userId of createdUserIds.splice(0)) {
    await db.delete(users).where(eq(users.id, userId))
  }
  for (const levelId of createdLevelIds.splice(0)) {
    await db.delete(vipLevels).where(eq(vipLevels.id, levelId))
  }
})

describe('vip-points-service — 会员赠点', () => {
  it('同一订单重放只发一次，流水 referenceId 可追', async () => {
    const { user, level } = await createFixture('13900000101', 5000)
    const orderId = randomUUID()
    const input = {
      userId: user.id,
      vipLevelId: level.id,
      orderId,
      orderNo: 'TEST-VIP-POINTS-1',
    }

    const first = await grantVipIncludedPoints(input)
    expect(first.granted).toBe(5000)
    expect(first.alreadyGranted).toBe(false)

    const second = await grantVipIncludedPoints(input)
    expect(second.granted).toBe(0)
    expect(second.alreadyGranted).toBe(true)

    const rows = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant'),
          eq(pointTransactions.referenceId, `vip:${orderId}`),
        ),
      )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.amountCents).toBe(5000)
  })

  it('并发回调只发一次（advisory lock 串行化）', async () => {
    const { user, level } = await createFixture('13900000102', 2000)
    const orderId = randomUUID()
    const input = {
      userId: user.id,
      vipLevelId: level.id,
      orderId,
      orderNo: 'TEST-VIP-POINTS-2',
    }

    const results = await Promise.all([
      grantVipIncludedPoints(input),
      grantVipIncludedPoints(input),
    ])
    const granted = results.reduce((sum, item) => sum + item.granted, 0)
    expect(granted).toBe(2000)

    const rows = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant'),
          eq(pointTransactions.referenceId, `vip:${orderId}`),
        ),
      )
    expect(rows).toHaveLength(1)
  })

  it('档位未配置 includedPoints 时不发点', async () => {
    const { user, level } = await createFixture('13900000103', 0)
    const result = await grantVipIncludedPoints({
      userId: user.id,
      vipLevelId: level.id,
      orderId: randomUUID(),
      orderNo: 'TEST-VIP-POINTS-3',
    })
    expect(result.granted).toBe(0)
    expect(result.pointsIncluded).toBe(0)
  })

  it('并发退款扣点只扣一次（同一订单串行化）', async () => {
    const { user, level } = await createFixture('13900000104', 2000)
    const orderId = randomUUID()
    const input = {
      userId: user.id,
      vipLevelId: level.id,
      orderId,
      orderNo: 'TEST-VIP-POINTS-4',
    }
    await grantVipIncludedPoints(input)

    const revokeInput = { userId: user.id, orderId, orderNo: input.orderNo }
    const results = await Promise.all([
      db.transaction((tx) => revokeVipIncludedPoints(revokeInput, tx)),
      db.transaction((tx) => revokeVipIncludedPoints(revokeInput, tx)),
    ])
    expect(results.reduce((sum, item) => sum + item.revoked, 0)).toBe(2000)

    const rows = await db
      .select()
      .from(pointTransactions)
      .where(
        and(
          eq(pointTransactions.userId, user.id),
          eq(pointTransactions.source, 'vip_grant_revoke'),
          eq(pointTransactions.referenceId, `vip-revoke:${orderId}`),
        ),
      )
    expect(rows).toHaveLength(1)
    expect(rows[0]?.amountCents).toBe(-2000)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
