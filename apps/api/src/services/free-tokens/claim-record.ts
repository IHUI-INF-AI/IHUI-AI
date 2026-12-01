// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「这一份我领了」的记账（2026-12-01 从路由里抽出来）。
 *
 * 为什么单独一层：这件事现在有两个触发点——用户自己点「标记为已领」，
 * 以及代领任务跑成功之后由服务端补记。两处若各写一份事务，迟早会长出两个口径
 * （一个算连续次数、一个不算，或者卡册等级不同）。抽成唯一入口，两边调用同一段代码。
 *
 * 幂等口径：同一周期重复调用只返回现状，不重复计数；撤销过的行复活而不是新插一行，
 * 否则唯一索引会把「撤销后重新领」挡成「你已经领过了」。
 */

import { and, eq, isNull, sql } from 'drizzle-orm'

import {
  freeTokenCards,
  freeTokenClaims,
  freeTokenOffers,
} from '@ihui/database'

import { db } from '../../db/index.js'
import { LEVEL_WEIGHT, cycleKeyFor, levelFor, type CardLevel, type Cadence } from './rules.js'

/** 取更大的等级。 */
function betterLevel(a: string, b: string): CardLevel {
  const wa = LEVEL_WEIGHT[(a as CardLevel) ?? 'paper'] ?? 0
  const wb = LEVEL_WEIGHT[(b as CardLevel) ?? 'paper'] ?? 0
  return (wa >= wb ? a : b) as CardLevel
}

export type RecordClaimResult =
  | {
      kind: 'ok'
      claimed: true
      alreadyClaimed: boolean
      amountCents: number
      cardLevel: CardLevel
      streakCount: number
    }
  | { kind: 'not_found' }
  | { kind: 'ended' }

/**
 * 记一次领取。
 *
 * 不抛业务错误，用 kind 表达三种结果：正常记账 / 条目不存在 / 活动已结束。
 * 路由层再翻译成 404 / 409，代领补记层则静默跳过——补记不该因为活动刚下架而报错。
 */
export async function recordOfferClaim(
  userId: string,
  offerId: string,
): Promise<RecordClaimResult> {
  const now = new Date()

  const [offer] = await db
    .select()
    .from(freeTokenOffers)
    .where(eq(freeTokenOffers.id, offerId))
    .limit(1)
  if (!offer) return { kind: 'not_found' }
  if (offer.status !== 'active') return { kind: 'ended' }

  const cadence = (offer.cadence as Cadence) ?? 'once'
  const cycleKey = cycleKeyFor(cadence, now)

  const result = await db.transaction(async (tx) => {
    const [existingClaim] = await tx
      .select()
      .from(freeTokenClaims)
      .where(
        and(
          eq(freeTokenClaims.userId, userId),
          eq(freeTokenClaims.offerId, offer.id),
          eq(freeTokenClaims.cycleKey, cycleKey),
        ),
      )
      .limit(1)

    // 本周期确实领着（没撤销过）：直接返回现状，不重复计数
    if (existingClaim && !existingClaim.revokedAt) {
      const [card] = await tx
        .select()
        .from(freeTokenCards)
        .where(and(eq(freeTokenCards.userId, userId), eq(freeTokenCards.offerId, offer.id)))
        .limit(1)
      return {
        alreadyClaimed: true,
        level: (card?.bestLevel as CardLevel) ?? 'lit',
        streakCount: card?.streakCount ?? 1,
      }
    }

    if (existingClaim) {
      // 撤销过又点了一次：把同一行复活，而不是被唯一索引挡成「你已经领过了」——
      // 那样页面显示已领、按撤销又告诉你没领过，用户直接卡死。
      await tx
        .update(freeTokenClaims)
        .set({ revokedAt: null, claimedAt: now, amountCents: offer.amountCents })
        .where(eq(freeTokenClaims.id, existingClaim.id))
    } else {
      await tx.insert(freeTokenClaims).values({
        userId,
        offerId: offer.id,
        cycleKey,
        claimedAt: now,
        amountCents: offer.amountCents,
      })
    }

    const counted = await tx
      .select({ count: sql<number>`COUNT(*)` })
      .from(freeTokenClaims)
      .where(
        and(
          eq(freeTokenClaims.userId, userId),
          eq(freeTokenClaims.offerId, offer.id),
          isNull(freeTokenClaims.revokedAt),
        ),
      )
    const streakCount = Number(counted[0]?.count ?? 1)
    const level = levelFor({
      cadence,
      streakCount,
      amountCents: offer.amountCents,
      claimed: true,
    })

    const [existing] = await tx
      .select()
      .from(freeTokenCards)
      .where(and(eq(freeTokenCards.userId, userId), eq(freeTokenCards.offerId, offer.id)))
      .limit(1)

    if (existing) {
      const best = betterLevel(existing.bestLevel, level)
      await tx
        .update(freeTokenCards)
        .set({
          level,
          bestLevel: best,
          streakCount,
          lastLitAt: now,
          endedAt: offer.status === 'active' ? null : existing.endedAt,
          updatedAt: now,
        })
        .where(eq(freeTokenCards.id, existing.id))
    } else {
      await tx.insert(freeTokenCards).values({
        userId,
        offerId: offer.id,
        level,
        bestLevel: level,
        streakCount,
        firstLitAt: now,
        lastLitAt: now,
      })
    }

    return { alreadyClaimed: false, level, streakCount }
  })

  return {
    kind: 'ok',
    claimed: true,
    alreadyClaimed: result.alreadyClaimed,
    amountCents: offer.amountCents,
    cardLevel: result.level,
    streakCount: result.streakCount,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
