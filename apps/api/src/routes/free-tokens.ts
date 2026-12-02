// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 免费额度雷达 —— 对外接口（前缀 /api/free-tokens，全部需登录）。
 *
 * 五个端点：
 *   GET  /offers          在架条目（按节奏分组）+ 今日可领总额 + 本周期领取状态
 *   GET  /summary         只取汇总（首屏轻量用）
 *   POST /offers/:id/claim   标记领取（幂等：同一周期只算一次）
 *   DELETE /offers/:id/claim 撤销本周期领取（手滑点错）
 *   GET  /cards           我的收集册（按亮度排序，绝版垫底）
 *
 * 两条纪律：
 * 1. 汇总金额只统计「能折算的」条目，并同时回传未折算条数，页面必须把它讲清楚，
 *    不能把 0 元的条目当成"免费额度为零"。
 * 2. 领取不是真的替用户点厂商按钮——我们做不到也不该做；它只记录"我今天领了这份"，
 *    用来点亮卡牌和算本月省了多少。文案上前端要写「标记为已领」，不是「一键代领」。
 */

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { and, asc, desc, eq, gte, inArray, isNull, ne, or, sql } from 'drizzle-orm'

import {
  freeTokenCards,
  freeTokenClaims,
  freeTokenOffers,
  freeTokenReports,
  aiRelayKeyPool,
} from '@ihui/database'

import { db } from '../db/index.js'
import { authenticate } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { encryptJSON } from '../utils/crypto.js'
import {
  cardSortKey,
  cycleKeyFor,
  levelFor,
  nextRefreshAt,
  type CardLevel,
  type Cadence,
} from '../services/free-tokens/rules.js'
import { matchRecipe } from '../services/free-tokens/claim-recipes.js'
import { recordOfferClaim } from '../services/free-tokens/claim-record.js'
import { syncOffersToToolLibrary } from '../services/free-tokens/sync-tools.js'
import {
  getClaimRun,
  requestClaimResume,
  startClaimRun,
} from '../services/free-tokens/claim-runner.js'

const listQuerySchema = z.object({
  cadence: z.enum(['daily', 'weekly', 'monthly', 'once']).optional(),
  status: z.enum(['active', 'ended', 'all']).default('active'),
  limit: z.coerce.number().int().min(1).max(300).default(200),
})

const idParamSchema = z.object({ id: z.uuid() })

/** 已结束条目最多回传多少条：够用户回看，又不至于把响应和历史一起无限撑大。 */
const MAX_ENDED_IN_LIST = 60

const reportBodySchema = z.object({
  // 只收 http/https：javascript: / file: / ftp: 这类链接抓取器永远抓不到，
  // 放进队列只会白占当天 5 条额度，还让提报人以为"报过了"。
  url: z
    .string()
    .trim()
    .min(8)
    .max(500)
    .refine((u) => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(u), '只收 http/https 链接'),
  note: z.string().trim().max(300).optional().nullable(),
  providerHint: z.string().trim().max(120).optional().nullable(),
})

/** 每人每天最多提报几条：防刷，也防一个人把队列塞满。 */
const MAX_REPORTS_PER_USER_DAY = 5
/** 「我提报的」最多回多少条。 */
const MAX_MY_REPORTS = 20

/** 一条对外条目。 */
interface OfferView {
  id: string
  provider: string
  title: string
  cadence: Cadence
  category: string
  amountText: string | null
  amountCents: number
  amountBasis: string | null
  howToClaim: string
  whereUsable: string | null
  threshold: string | null
  validUntil: string | null
  deadline: string | null
  claimUrl: string | null
  claimMode: string | null
  /** 客户端深链：非空时前端先尝试唤起本机客户端 */
  deepLink: string | null
  /** 官网下载页：深链唤不起时的兜底落点 */
  downloadUrl: string | null
  verifyStatus: string
  verifyUrl: string | null
  quote: string | null
  status: string
  baseLevel: CardLevel
  endedAt: string | null
  verifiedAt: string | null
  /** 当前用户在本周期是否已标记领取 */
  claimed: boolean
  /** 当前用户这张卡的等级（未领=baseLevel） */
  cardLevel: CardLevel
  /** 当前用户累计有效领取次数 */
  streakCount: number
  /**
   * 「让 AI 帮我领」能不能用（2026-12-01）。
   *
   * 只有登记过配方的厂商才回 available:true。没登记的一律 false，
   * 前端就只显示「去官方页领」——宁可少一个按钮，也不要给一个点了必然失败的入口。
   */
  agentClaim: {
    available: boolean
    recipeKey?: string
    level?: 'guided' | 'auto'
    capability?: string
    /** 这一档能替人做到哪一步；如实给前端展示，不吹成「全自动」 */
    loginHint?: string
  }
}

/**
 * 一条 offer 的代领可用性。
 *
 * 已结束的活动一律不可代领：点开一个已经关掉的活动页，只会让用户白等一分钟。
 */
function describeAgentClaim(
  provider: string,
  title: string,
  status: string,
): OfferView['agentClaim'] {
  if (status !== 'active') return { available: false }
  const recipe = matchRecipe(provider, title)
  if (!recipe) return { available: false }
  return {
    available: true,
    recipeKey: recipe.key,
    level: recipe.level,
    capability: recipe.capability,
    loginHint: recipe.loginWall.hint,
  }
}

/** 各节奏当前周期键，供领取状态判断。 */
function currentCycleKeys(now: Date): Record<Cadence, string> {
  return {
    daily: cycleKeyFor('daily', now),
    weekly: cycleKeyFor('weekly', now),
    monthly: cycleKeyFor('monthly', now),
    once: 'once',
  }
}

/** 本月起点（北京时间 1 号 0 点）。 */
function monthStart(now: Date): Date {
  const { year, month, offsetMinutes } = monthStartParts(now)
  return new Date(Date.UTC(year, month - 1, 1) - offsetMinutes * 60_000)
}

/** 拆出北京时间的年月与偏移。 */
function monthStartParts(now: Date): { year: number; month: number; offsetMinutes: number } {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
  })
  const parts = fmt.formatToParts(now)
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? '1970')
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? '1')
  return { year, month, offsetMinutes: 480 }
}

export const freeTokensRoutes: FastifyPluginAsync = async (server) => {
  // 软鉴权：列表与汇总对匿名访客开放。
  //
  // 为什么不再「全站必须登录」：羊毛本身就是给访客看的公开信息，先挡住内容再让人注册，
  // 等于把唯一的转化入口关死——页面对新访客永远是一片空白。登录只用来认领「我领过没」
  // 与卡册，这两件事才真的需要身份。匿名请求失败不中断，只把 userId 留空，
  // 由需要身份的端点自己拦。
  server.addHook('preHandler', async (request: FastifyRequest) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as { statusCode?: number }).statusCode
      if (statusCode === 401 || statusCode === 403) {
        // 匿名访客的正常分支：不动声色地继续，列表与汇总照常返回
        request.userId = undefined
        return
      }
      // 502 / 内部异常绝不能读成「你没登录」：原样抛，让调用方看到真实故障，
      // 否则一次 DB 抖动就会把用户骗去重新登录，问题被藏起来。
      throw e
    }
  })
  // 需要身份的端点显式取 userId，避免非空断言的 `!` 把「匿名」这个真实状态掩盖掉。
  const requireUserId = (request: FastifyRequest, reply: FastifyReply): string | null => {
    if (!request.userId) {
      void reply.status(401).send(error(401, '请先登录'))
      return null
    }
    return request.userId
  }

  // ---------------------------------------------------------------------------
  // 列表
  // ---------------------------------------------------------------------------
  server.get('/offers', async (request, reply) => {
    const parsed = listQuerySchema.safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, '参数不合法'))
    }
    const { cadence, status, limit } = parsed.data
    const userId = request.userId ?? null
    const now = new Date()
    const keys = currentCycleKeys(now)

    // 在架与已结束分开查。两条混在一个 200 条的窗口里按权重排序，历史条目会一直攒，
    // 迟早把在架的都挤出窗口——页面变成一屏「已结束」，而真正能领的一条都不剩。
    //
    // 另外：未核实（verifyStatus='unverified'）一律不进在架列表。这类条目只有模型
    // 转述、没有抓到官方页面原话，展示出去等于拿用户当测试样本——要么页面真出现过
    // 那句话，要么不上。它们仍留在库里，等下一轮抓到原话就自动转 verified 出现在列表。
    const verifiedOnly = ne(freeTokenOffers.verifyStatus, 'unverified')
    const activeWhere = cadence
      ? and(
          eq(freeTokenOffers.status, 'active'),
          eq(freeTokenOffers.cadence, cadence),
          verifiedOnly,
        )
      : and(eq(freeTokenOffers.status, 'active'), verifiedOnly)
    const endedWhere = cadence
      ? and(
          ne(freeTokenOffers.status, 'active'),
          ne(freeTokenOffers.status, 'merged'),
          eq(freeTokenOffers.cadence, cadence),
        )
      : and(ne(freeTokenOffers.status, 'active'), ne(freeTokenOffers.status, 'merged'))

    const activeRows =
      status === 'ended'
        ? []
        : await db
            .select()
            .from(freeTokenOffers)
            .where(activeWhere)
            .orderBy(
              desc(freeTokenOffers.sortWeight),
              desc(freeTokenOffers.amountCents),
              asc(freeTokenOffers.title),
            )
            .limit(limit)

    const endedRows =
      status === 'active'
        ? []
        : await db
            .select()
            .from(freeTokenOffers)
            .where(endedWhere)
            .orderBy(desc(freeTokenOffers.endedAt), desc(freeTokenOffers.sortWeight))
            .limit(MAX_ENDED_IN_LIST)

    const rows = [...activeRows, ...endedRows]

    // 一次取该用户的领取记录与卡牌，避免逐条 N+1（匿名访客没有这些，直接跳过查询）
    const offerIds = rows.map((r) => r.id)
    const claims =
      offerIds.length && userId
        ? await db
            .select({
              offerId: freeTokenClaims.offerId,
              cycleKey: freeTokenClaims.cycleKey,
              amountCents: freeTokenClaims.amountCents,
              claimedAt: freeTokenClaims.claimedAt,
            })
            .from(freeTokenClaims)
            .where(
              and(
                eq(freeTokenClaims.userId, userId),
                inArray(freeTokenClaims.offerId, offerIds),
                isNull(freeTokenClaims.revokedAt),
              ),
            )
        : []
    const cards =
      offerIds.length && userId
        ? await db
            .select()
            .from(freeTokenCards)
            .where(
              and(eq(freeTokenCards.userId, userId), inArray(freeTokenCards.offerId, offerIds)),
            )
        : []

    const claimByOffer = new Map(claims.map((c) => [c.offerId, c]))
    const cardByOffer = new Map(cards.map((c) => [c.offerId, c]))

    const offers: OfferView[] = rows.map((r) => {
      const card = cardByOffer.get(r.id)
      const claim = claimByOffer.get(r.id)
      const cadenceKey = keys[(r.cadence as Cadence) ?? 'once']
      const claimed = Boolean(claim && claim.cycleKey === cadenceKey)
      return {
        id: r.id,
        provider: r.provider,
        title: r.title,
        cadence: r.cadence as Cadence,
        category: r.category,
        amountText: r.amountText,
        amountCents: r.amountCents,
        amountBasis: r.amountBasis,
        howToClaim: r.howToClaim,
        whereUsable: r.whereUsable,
        threshold: r.threshold,
        validUntil: r.validUntil,
        deadline: r.deadline ? r.deadline.toISOString() : null,
        claimUrl: r.claimUrl,
        claimMode: r.claimMode,
        deepLink: r.deepLink,
        downloadUrl: r.downloadUrl,
        verifyStatus: r.verifyStatus,
        verifyUrl: r.verifyUrl,
        quote: r.quoteSnapshot,
        status: r.status,
        baseLevel: (r.baseLevel as CardLevel) ?? 'paper',
        endedAt: r.endedAt ? r.endedAt.toISOString() : null,
        verifiedAt: r.lastCheckedAt ? r.lastCheckedAt.toISOString() : null,
        claimed,
        cardLevel: (card?.bestLevel as CardLevel) ?? (claimed ? 'lit' : 'paper'),
        streakCount: card?.streakCount ?? (claimed ? 1 : 0),
        agentClaim: describeAgentClaim(r.provider, r.title, r.status),
      }
    })

    // 今日可领：只算在架、且能折算的，同时如实回传未折算条数
    const active = offers.filter((o) => o.status === 'active')
    const totalCents = active.reduce((sum, o) => sum + o.amountCents, 0)
    const unpricedCount = active.filter((o) => o.amountCents === 0).length

    const monthClaimed = userId
      ? await db
          .select({ total: sql<number>`COALESCE(SUM(${freeTokenClaims.amountCents}), 0)` })
          .from(freeTokenClaims)
          .where(
            and(
              eq(freeTokenClaims.userId, userId),
              isNull(freeTokenClaims.revokedAt),
              gte(freeTokenClaims.claimedAt, monthStart(now)),
            ),
          )
      : []

    const groups = {
      daily: offers.filter((o) => o.cadence === 'daily' && o.status === 'active'),
      weekly: offers.filter((o) => o.cadence === 'weekly' && o.status === 'active'),
      monthly: offers.filter((o) => o.cadence === 'monthly' && o.status === 'active'),
      once: offers.filter((o) => o.cadence === 'once' && o.status === 'active'),
      ended: offers.filter((o) => o.status !== 'active'),
    }

    return success({
      offers,
      groups,
      summary: {
        todayCents: totalCents,
        unpricedCount,
        activeCount: active.length,
        myMonthCents: Number(monthClaimed[0]?.total ?? 0),
        nextRefreshAt: nextRefreshAt(now).toISOString(),
        serverNow: now.toISOString(),
      },
    })
  })

  // ---------------------------------------------------------------------------
  // 汇总（首屏轻量）
  // ---------------------------------------------------------------------------
  server.get('/summary', async (request) => {
    const userId = request.userId ?? null
    const now = new Date()
    const agg = await db
      .select({
        total: sql<number>`COALESCE(SUM(${freeTokenOffers.amountCents}), 0)`,
        count: sql<number>`COUNT(*)`,
        unpriced: sql<number>`COUNT(*) FILTER (WHERE ${freeTokenOffers.amountCents} = 0)`,
      })
      .from(freeTokenOffers)
      .where(eq(freeTokenOffers.status, 'active'))

    const monthClaimed = userId
      ? await db
          .select({ total: sql<number>`COALESCE(SUM(${freeTokenClaims.amountCents}), 0)` })
          .from(freeTokenClaims)
          .where(
            and(
              eq(freeTokenClaims.userId, userId),
              isNull(freeTokenClaims.revokedAt),
              gte(freeTokenClaims.claimedAt, monthStart(now)),
            ),
          )
      : []

    const myCards = userId
      ? await db
          .select({ count: sql<number>`COUNT(*)` })
          .from(freeTokenCards)
          .where(eq(freeTokenCards.userId, userId))
      : []

    return success({
      todayCents: Number(agg[0]?.total ?? 0),
      activeCount: Number(agg[0]?.count ?? 0),
      unpricedCount: Number(agg[0]?.unpriced ?? 0),
      myMonthCents: Number(monthClaimed[0]?.total ?? 0),
      myCardCount: Number(myCards[0]?.count ?? 0),
      nextRefreshAt: nextRefreshAt(now).toISOString(),
      serverNow: now.toISOString(),
    })
  })

  // ---------------------------------------------------------------------------
  // 标记领取（幂等）
  // ---------------------------------------------------------------------------
  server.post('/offers/:id/claim', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '条目 ID 不合法'))
    const userId = requireUserId(request, reply)
    if (!userId) return
    const result = await recordOfferClaim(userId, parsed.data.id)
    if (result.kind === 'not_found') {
      return reply.status(404).send(error(404, '条目不存在'))
    }
    if (result.kind === 'ended') {
      return reply.status(409).send(error(409, '这个活动已经结束了，领不了'))
    }
    return success({
      claimed: result.claimed,
      alreadyClaimed: result.alreadyClaimed,
      amountCents: result.amountCents,
      cardLevel: result.cardLevel,
      streakCount: result.streakCount,
    })
  })

  // ---------------------------------------------------------------------------
  // 撤销本周期领取
  // ---------------------------------------------------------------------------
  server.delete('/offers/:id/claim', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '条目 ID 不合法'))
    const userId = requireUserId(request, reply)
    if (!userId) return
    const now = new Date()

    const [offer] = await db
      .select()
      .from(freeTokenOffers)
      .where(eq(freeTokenOffers.id, parsed.data.id))
      .limit(1)
    if (!offer) return reply.status(404).send(error(404, '条目不存在'))

    const cadence = (offer.cadence as Cadence) ?? 'once'
    const cycleKey = cycleKeyFor(cadence, now)

    const result = await db.transaction(async (tx) => {
      const revoked = await tx
        .update(freeTokenClaims)
        .set({ revokedAt: now })
        .where(
          and(
            eq(freeTokenClaims.userId, userId),
            eq(freeTokenClaims.offerId, offer.id),
            eq(freeTokenClaims.cycleKey, cycleKey),
            isNull(freeTokenClaims.revokedAt),
          ),
        )
        .returning({ id: freeTokenClaims.id })

      if (revoked.length === 0) return { revoked: false, level: null, streakCount: 0 }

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
      const streakCount = Number(counted[0]?.count ?? 0)
      const level =
        streakCount === 0
          ? 'paper'
          : levelFor({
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
        await tx
          .update(freeTokenCards)
          .set({ level, streakCount, updatedAt: now })
          .where(eq(freeTokenCards.id, existing.id))
      }

      return { revoked: true, level, streakCount }
    })

    if (!result.revoked) return reply.status(409).send(error(409, '本周期没有可撤销的领取记录'))
    return success({
      revoked: true,
      cardLevel: result.level,
      streakCount: result.streakCount,
    })
  })

  // ---------------------------------------------------------------------------
  // 让 AI 帮我去领（2026-12-01）
  //
  // 这不是「代用户点任意厂商按钮」的通用能力，而是配方白名单的执行入口：
  // 只有登记过配方的厂商才走到这里，配方里的地址全部落在官方域名内，
  // 步骤里每一步都写死了「找不到怎么办」。没配方的厂商在上面的列表里就已经是
  // agentClaim.available=false，前端根本不会给按钮。
  // ---------------------------------------------------------------------------
  server.post('/offers/:id/agent-claim', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '条目 ID 不合法'))
    const userId = requireUserId(request, reply)
    if (!userId) return

    const result = await startClaimRun({ userId, offerId: parsed.data.id })
    if (result.kind === 'unsupported') {
      // 422 而不是 500：这是我们主动不做，不是坏了
      return reply.status(422).send(error(422, result.message))
    }
    if (result.kind === 'busy') {
      return reply.status(409).send(error(409, result.message))
    }
    return success({
      runId: result.runId,
      recipeKey: result.recipeKey,
      level: result.level,
      capability: result.capability,
    })
  })

  // ---------------------------------------------------------------------------
  // 代领任务进度（前端每 2 秒轮一次）
  // ---------------------------------------------------------------------------
  server.get('/agent-claim/:runId', async (request, reply) => {
    const parsed = z.object({ runId: z.uuid() }).safeParse(request.params ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '任务 ID 不合法'))
    const userId = requireUserId(request, reply)
    if (!userId) return

    const result = await getClaimRun(parsed.data.runId, userId)
    // 别人的任务一律按「不存在」处理：不暴露这条任务属于谁
    if (result.kind === 'not_found' || result.kind === 'forbidden') {
      return reply.status(404).send(error(404, '任务不存在'))
    }
    return success(result.run)
  })

  // ---------------------------------------------------------------------------
  // 「我已经处理好了，继续」
  //
  // 人在那个浏览器窗口里扫完码、填完验证码、做完实名之后点这一下。
  // 执行器看到信号就立刻往下走，不再靠「页面上的字消失没有」去猜。
  // ---------------------------------------------------------------------------
  server.post('/agent-claim/:runId/resume', async (request, reply) => {
    const parsed = z.object({ runId: z.uuid() }).safeParse(request.params ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '任务 ID 不合法'))
    const userId = requireUserId(request, reply)
    if (!userId) return

    const result = await requestClaimResume(parsed.data.runId, userId)
    if (result === 'not_found') return reply.status(404).send(error(404, '任务不存在'))
    if (result === 'not_waiting') {
      return reply.status(409).send(error(409, '这条任务现在不在等人，没有可继续的步骤'))
    }
    return success({ resumed: true })
  })

  // ---------------------------------------------------------------------------
  // 我的收集册
  // ---------------------------------------------------------------------------
  server.get('/cards', async (request, reply) => {
    const userId = requireUserId(request, reply)
    if (!userId) return

    const rows = await db
      .select({
        card: freeTokenCards,
        offer: {
          id: freeTokenOffers.id,
          provider: freeTokenOffers.provider,
          title: freeTokenOffers.title,
          cadence: freeTokenOffers.cadence,
          amountCents: freeTokenOffers.amountCents,
          amountText: freeTokenOffers.amountText,
          claimUrl: freeTokenOffers.claimUrl,
          status: freeTokenOffers.status,
          endedAt: freeTokenOffers.endedAt,
          deadline: freeTokenOffers.deadline,
        },
      })
      .from(freeTokenCards)
      .innerJoin(freeTokenOffers, eq(freeTokenCards.offerId, freeTokenOffers.id))
      .where(eq(freeTokenCards.userId, userId))
      .limit(500)

    const cards = rows
      .map((r) => {
        const level = (r.card.bestLevel as CardLevel) ?? (r.card.level as CardLevel) ?? 'lit'
        const ended = Boolean(r.card.endedAt || r.offer.status === 'ended')
        return {
          id: r.card.id,
          offerId: r.offer.id,
          provider: r.offer.provider,
          title: r.offer.title,
          cadence: r.offer.cadence as Cadence,
          amountCents: r.offer.amountCents,
          amountText: r.offer.amountText,
          claimUrl: r.offer.claimUrl,
          level,
          streakCount: r.card.streakCount,
          firstLitAt: r.card.firstLitAt.toISOString(),
          lastLitAt: r.card.lastLitAt.toISOString(),
          ended,
          endedAt: r.card.endedAt ? r.card.endedAt.toISOString() : null,
          /** 绝版章文案：活动最后一天 */
          endLabel: ended && r.offer.deadline ? r.offer.deadline.toISOString().slice(0, 10) : null,
          sortKey: cardSortKey(level, ended, r.offer.amountCents),
        }
      })
      .sort((a, b) => b.sortKey - a.sortKey)

    const stats = {
      total: cards.length,
      rainbow: cards.filter((c) => c.level === 'rainbow').length,
      gold: cards.filter((c) => c.level === 'gold').length,
      blue: cards.filter((c) => c.level === 'blue').length,
      lit: cards.filter((c) => c.level === 'lit').length,
      ended: cards.filter((c) => c.ended).length,
    }

    return success({ cards, stats })
  })

  // ---------------------------------------------------------------------------
  // 提报一条羊毛
  //
  // 提报要登录：不是为了挡人，而是为了能回话。「你报的这条为什么没收录」必须能答，
  // 匿名提报答不了，最后就变成一个人往黑洞里扔链接。也不要绕过判定：
  // 提报只进队列，预筛/硬毙/模型判定/准入门一个不少。
  // ---------------------------------------------------------------------------
  server.post('/reports', async (request, reply) => {
    const userId = requireUserId(request, reply)
    if (!userId) return
    const parsed = reportBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '参数不合法'))

    let target: URL
    try {
      target = new URL(parsed.data.url)
    } catch {
      return reply.status(400).send(error(400, '链接格式不对，要带 https://'))
    }
    if (!/^https?:$/.test(target.protocol)) {
      return reply.status(400).send(error(400, '只收 http/https 链接'))
    }

    const now = new Date()
    const [recent] = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(freeTokenReports)
      .where(
        and(
          eq(freeTokenReports.userId, userId),
          gte(freeTokenReports.createdAt, new Date(now.getTime() - 24 * 3600_000)),
        ),
      )
    if (Number(recent?.count ?? 0) >= MAX_REPORTS_PER_USER_DAY) {
      return reply.status(429).send(error(429, '提报得太频繁了，等这批审完再来'))
    }

    // 已经在队列里的同一条链接不再重复收：重复提报只会让核实队列变长，不会更快出结果
    const [dup] = await db
      .select({ id: freeTokenReports.id })
      .from(freeTokenReports)
      .where(
        and(
          eq(freeTokenReports.url, parsed.data.url),
          or(eq(freeTokenReports.status, 'pending'), eq(freeTokenReports.status, 'processing')),
        ),
      )
      .limit(1)
    if (dup) return reply.status(409).send(error(409, '这条链接已经在核实队列里了'))

    const [created] = await db
      .insert(freeTokenReports)
      .values({
        userId,
        url: parsed.data.url,
        note: parsed.data.note?.trim() || null,
        providerHint: parsed.data.providerHint?.trim() || null,
        status: 'pending',
      })
      .returning({ id: freeTokenReports.id, createdAt: freeTokenReports.createdAt })

    return success({
      id: created?.id ?? null,
      status: 'pending',
      message: '收到，核实通过后会自动出现在列表里',
      createdAt: created?.createdAt ? created.createdAt.toISOString() : now.toISOString(),
    })
  })

  // ---------------------------------------------------------------------------
  // 我提报的（含处理结果与驳回理由）
  // ---------------------------------------------------------------------------
  server.get('/reports/mine', async (request, reply) => {
    const userId = requireUserId(request, reply)
    if (!userId) return

    const rows = await db
      .select({
        id: freeTokenReports.id,
        url: freeTokenReports.url,
        note: freeTokenReports.note,
        providerHint: freeTokenReports.providerHint,
        status: freeTokenReports.status,
        rejectReason: freeTokenReports.rejectReason,
        candidateId: freeTokenReports.candidateId,
        createdAt: freeTokenReports.createdAt,
        reviewedAt: freeTokenReports.reviewedAt,
      })
      .from(freeTokenReports)
      .where(eq(freeTokenReports.userId, userId))
      .orderBy(desc(freeTokenReports.createdAt))
      .limit(MAX_MY_REPORTS)

    return success({
      reports: rows.map((r) => ({
        id: r.id,
        url: r.url,
        note: r.note,
        providerHint: r.providerHint,
        status: r.status,
        rejectReason: r.rejectReason,
        candidateId: r.candidateId,
        createdAt: r.createdAt.toISOString(),
        reviewedAt: r.reviewedAt ? r.reviewedAt.toISOString() : null,
      })),
    })
  })

  // ---------------------------------------------------------------------------
  // 配方健康：最近一次体检结论（巡查每轮末尾自动跑，只读，不含任何用户数据）
  // ---------------------------------------------------------------------------
  server.get('/recipe-health', async () => {
    const root = process.env.IHUI_PROD_ROOT ?? process.cwd()
    const file = join(root, '.tmp', 'free-token-recipe-probe.json')
    try {
      const probe = JSON.parse(readFileSync(file, 'utf8')) as {
        at?: string
        total?: number
        reachable?: number
        atLoginWall?: number
        inconclusive?: number
        unreachable?: unknown[]
      }
      const total = probe.total ?? 0
      const unreachable = probe.unreachable?.length ?? 0
      // healthy 的定义很窄：全部可达且全部停在登录墙。任何一家没停在墙前，
      // 要么改版了、要么直接放行到控制台，配方都该重新核对。
      const verdict =
        unreachable > 0
          ? 'unreachable'
          : (probe.atLoginWall ?? 0) === total
            ? 'healthy'
            : 'attention'
      return success({ probe, verdict })
    } catch {
      return success({ probe: null, verdict: 'unknown' })
    }
  })

  // ---------------------------------------------------------------------------
  // 领到的 key 存进项目号池（2026-12-03 立）
  //
  // 用户口径：「接通好项目里的号池」。免费额度领到的多是 API key，光在雷达上
  // 打个「我领了」的勾，项目本身一个 token 都用不上。这个端点把 key 加密写进
  // ai_relay_key_pool，中转调度就能直接用它；remark 与 extra_metadata 留下
  // 来源条目，日后排查「这把 key 哪来的」不用靠记忆。
  //
  // 安全：apiKey 只进密文列，响应只回脱敏前缀；providerCode 不在已注册渠道里时
  // 先以停用态入库（isEnabled=false）——未注册渠道调度器不认，启用它只会制造
  // 「池里有 key 却调不通」的假象。
  // ---------------------------------------------------------------------------
  const poolBodySchema = z.object({
    apiKey: z.string().min(8).max(4096),
    providerCode: z.string().min(1).max(64).optional(),
    priority: z.number().int().optional(),
  })

  server.post('/offers/:id/pool', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '条目 ID 不合法'))
    const userId = requireUserId(request, reply)
    if (!userId) return
    const body = poolBodySchema.safeParse(request.body ?? {})
    if (!body.success)
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))

    const [offer] = await db
      .select()
      .from(freeTokenOffers)
      .where(eq(freeTokenOffers.id, parsed.data.id))
      .limit(1)
    if (!offer) return reply.status(404).send(error(404, '条目不存在'))
    if (offer.status !== 'active')
      return reply.status(409).send(error(409, '这个活动已经结束了，别往里存了'))

    const providerCode = body.data.providerCode ?? guessRelayProviderCode(offer.provider)
    if (!providerCode) {
      return reply.status(400).send(error(400, '认不出这家该用哪个中转渠道，请显式传 providerCode'))
    }
    const registered = await db
      .select({ code: aiRelayKeyPool.providerCode })
      .from(aiRelayKeyPool)
      .groupBy(aiRelayKeyPool.providerCode)
    const known = new Set(registered.map((r) => r.code))
    const enabled = known.has(providerCode)

    const apiKey = body.data.apiKey.trim()
    const [row] = await db
      .insert(aiRelayKeyPool)
      .values({
        providerCode,
        name: `${offer.provider} 免费额度`.slice(0, 128),
        apiKeyEnc: JSON.stringify(encryptJSON(apiKey)),
        keyPrefix: makeKeyPrefix(apiKey),
        priority: body.data.priority ?? 0,
        weight: 1,
        isEnabled: enabled,
        remark: `免费额度雷达：${offer.provider} / ${offer.title}`.slice(0, 500),
        extraMetadata: {
          freeTokenOfferId: offer.id,
          freeTokenOfferSlug: offer.slug,
          savedByUserId: userId,
          savedAt: new Date().toISOString(),
        },
      })
      .returning({
        id: aiRelayKeyPool.id,
        providerCode: aiRelayKeyPool.providerCode,
        keyPrefix: aiRelayKeyPool.keyPrefix,
        isEnabled: aiRelayKeyPool.isEnabled,
      })

    return success({
      id: row?.id,
      providerCode: row?.providerCode,
      keyPrefix: row?.keyPrefix,
      enabled: row?.isEnabled ?? false,
      note: enabled ? '已存入号池并启用' : '渠道未注册，已存入但未启用，请到中转后台确认渠道',
    })
  })

  // ---------------------------------------------------------------------------
  // 手动触发「额度 → 工具库」同源同步（admin）
  // 日常由雷达每轮上架后自动跑，这个端点只在排查「工具库怎么没更新」时用。
  // ---------------------------------------------------------------------------
  server.post('/sync-tools', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const result = await syncOffersToToolLibrary()
    return success(result)
  })
}

/** 从厂商名猜中转渠道 code（只认已经在池里出现过的口径，猜不出返回 null）。 */
function guessRelayProviderCode(provider: string): string | null {
  const p = provider.toLowerCase()
  const map: readonly [RegExp, string][] = [
    [/硅基流动|siliconflow/, 'siliconflow'],
    [/openrouter/, 'openrouter'],
    [/groq/, 'groq'],
    [/deepseek/, 'deepseek'],
    [/gemini/, 'gemini'],
    [/openai/, 'openai'],
    [/qwen|通义千问/, 'qwen'],
    [/zhipu|智谱|glm/, 'zhipu'],
    [/moonshot|kimi|月之暗面/, 'moonshot'],
    [/minimax/, 'minimax'],
    [/stepfun|阶跃/, 'stepfun'],
  ]
  for (const [re, code] of map) if (re.test(p)) return code
  return null
}

/** 响应里只给脱敏前缀：前 4 + 后 4，和 key 池后台一个口径。 */
function makeKeyPrefix(key: string): string {
  if (key.length <= 8) return '***'
  return `${key.slice(0, 4)}***${key.slice(-4)}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
