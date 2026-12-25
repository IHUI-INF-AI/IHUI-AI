// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, gt, desc, sql, and } from 'drizzle-orm'
import { db } from '../db/index.js'
import { zhihuiValueAccounts, agents, lessons, users } from '@ihui/database'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { bizDayKey } from '../utils/biz-day.js'
import { notInternalUserSql } from '../services/external-business-scope.js'

// =============================================================================
// Zod schemas
// =============================================================================

const periodSchema = z.enum(['day', 'week', 'month', 'total']).default('total')
const limitSchema = z.coerce.number().int().min(1).max(100).default(20)

/**
 * 2026-12-16:排行榜页面(Web 与 RN 共用)历史上按 `range=weekly|monthly|allTime` 传参,
 * 后端只认 `period=day|week|month|total` ⇒ 前端拿到的是默认 total 榜,周期切换形同虚设。
 * 这里把两套词表都收进来,range 只是 period 的别名,不再出现第二套频段。
 */
const RANGE_ALIAS: Record<string, 'day' | 'week' | 'month' | 'total'> = {
  daily: 'day',
  day: 'day',
  weekly: 'week',
  week: 'week',
  monthly: 'month',
  month: 'month',
  alltime: 'total',
  total: 'total',
}

const usersRankingQuerySchema = z.object({
  period: z.transform(emptyToUndefined).pipe(periodSchema).optional(),
  range: z.transform(emptyToUndefined).pipe(z.string()).optional(),
  limit: z.transform(emptyToUndefined).pipe(limitSchema),
  /** 按指定用户回查其在全量榜中的真实名次（不要求该用户落在前 limit 名内） */
  userId: z.transform(emptyToUndefined).pipe(z.string().optional()).optional(),
})

const normalizePeriod = (period?: string, range?: string): 'day' | 'week' | 'month' | 'total' => {
  const raw = (period ?? range ?? '').toLowerCase()
  return RANGE_ALIAS[raw] ?? 'total'
}

// =============================================================================
// 路由
// =============================================================================

const rankingRoutes: FastifyPluginAsync = async (server) => {
  // GET /users — 用户积分榜（支持 day/week/month/total 时间范围）
  // 2026-12-16:补 join users 取昵称与头像,并补 rank 序号 —— 客户端排行榜只渲染
  // nickname/avatar/rank/points 四个字段,旧实现只回 userId/points/level/experience,
  // 页面拿到的是「一串 UUID」,只能自己编昵称。字段口径与 @ihui/shared toRankingRows 对齐。
  server.get('/users', async (request, reply) => {
    const parsed = usersRankingQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { limit, userId } = parsed.data
    const period = normalizePeriod(parsed.data.period, parsed.data.range)

    // 智汇值榜与账户页同口径：余额 + 当日赠送 - 预扣（不小于 0），旧口径只取 balanceCents 会少一份今日赠送。
    const today = bizDayKey(new Date())
    const availableCentsExpr = sql<number>`GREATEST(0, ${zhihuiValueAccounts.balanceCents} + CASE WHEN ${zhihuiValueAccounts.dailyDate} = ${today} THEN ${zhihuiValueAccounts.dailyCents} ELSE 0 END - ${zhihuiValueAccounts.reservedCents})`
    const orderColumn =
      period === 'total' ? availableCentsExpr : sql<number>`${zhihuiValueAccounts.experience}`

    if (userId) {
      const targetRows = await db
        .select({
          userId: zhihuiValueAccounts.userId,
          points: availableCentsExpr,
          level: zhihuiValueAccounts.level,
          experience: zhihuiValueAccounts.experience,
          nickname: users.nickname,
          avatar: users.avatar,
        })
        .from(zhihuiValueAccounts)
        .leftJoin(users, eq(users.id, zhihuiValueAccounts.userId))
        .where(
          and(
            eq(zhihuiValueAccounts.userId, userId),
            notInternalUserSql(zhihuiValueAccounts.userId),
          ),
        )
        .limit(1)
      const target = targetRows[0]
      if (!target) return reply.send(success({ list: [], period }))
      const higherRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(zhihuiValueAccounts)
        .where(
          and(gt(orderColumn, target.points ?? 0), notInternalUserSql(zhihuiValueAccounts.userId)),
        )
      return reply.send(
        success({
          list: [
            {
              id: target.userId,
              rank: (higherRows[0]?.count ?? 0) + 1,
              nickname: target.nickname ?? '',
              avatar: target.avatar ?? null,
              points: target.points ?? 0,
              level: target.level ?? 0,
              experience: target.experience ?? 0,
            },
          ],
          period,
        }),
      )
    }

    const rows = await db
      .select({
        userId: zhihuiValueAccounts.userId,
        points: availableCentsExpr,
        level: zhihuiValueAccounts.level,
        experience: zhihuiValueAccounts.experience,
        nickname: users.nickname,
        avatar: users.avatar,
      })
      .from(zhihuiValueAccounts)
      .leftJoin(users, eq(users.id, zhihuiValueAccounts.userId))
      .where(notInternalUserSql(zhihuiValueAccounts.userId))
      .orderBy(desc(orderColumn))
      .limit(limit)

    const list = rows.map((row, index) => ({
      id: row.userId,
      rank: index + 1,
      nickname: row.nickname ?? '',
      avatar: row.avatar ?? null,
      points: row.points ?? 0,
      level: row.level ?? 0,
      experience: row.experience ?? 0,
    }))
    return reply.send(success({ list, period }))
  })

  // GET /agents — 智能体热度榜（按 usage_count 降序）
  server.get('/agents', async (request, reply) => {
    const parsed = z
      .object({ limit: z.transform(emptyToUndefined).pipe(limitSchema) })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { limit } = parsed.data
    const list = await db
      .select({
        agentId: agents.agentId,
        name: agents.name,
        avatar: agents.avatar,
        usageCount: agents.usageCount,
        likeCount: agents.likeCount,
        shareCount: agents.shareCount,
      })
      .from(agents)
      .where(eq(agents.status, 'published'))
      .orderBy(desc(agents.usageCount))
      .limit(limit)
    return reply.send(success({ list }))
  })

  // GET /courses — 课程人气榜（按 signup_count 降序）
  server.get('/courses', async (request, reply) => {
    const parsed = z
      .object({ limit: z.transform(emptyToUndefined).pipe(limitSchema) })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { limit } = parsed.data
    const list = await db
      .select({
        id: lessons.id,
        title: lessons.title,
        coverImage: lessons.coverImage,
        signupCount: lessons.signupCount,
        viewCount: lessons.viewCount,
      })
      .from(lessons)
      .where(eq(lessons.isPublished, true))
      .orderBy(desc(lessons.signupCount))
      .limit(limit)
    return reply.send(success({ list }))
  })

  // GET /lists — 榜单列表（返回各榜单元信息，供前端选择展示）
  server.get('/lists', async (_request, reply) => {
    const lists = [
      { key: 'users', name: '用户智汇值榜', periods: ['day', 'week', 'month', 'total'] },
      { key: 'agents', name: '智能体热度榜', periods: ['total'] },
      { key: 'courses', name: '课程人气榜', periods: ['total'] },
    ]
    return reply.send(success({ lists }))
  })
}

export default rankingRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
