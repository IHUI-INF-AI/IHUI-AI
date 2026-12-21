// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { eq, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { signInRecords } from '@ihui/database'
import { authenticate } from '../plugins/auth.js'
import {
  ensureDailyCreditRow,
  findLeaderboard,
  findTodaySignIn,
  findSignInRecord,
  findSignInHistory,
  findRecentSignInRecords,
  calculateConsecutiveDays,
  signInWithPoints,
  findLevels,
  findCurrentLevel,
  resolveDailyGrantPoints,
} from '../db/gamification-queries.js'
import { dailyCreditStateOf, availableOf } from '../services/daily-credits.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import {
  calcSignInReward,
  todayString,
  shiftDate,
  signInCycleDay,
  SIGN_IN_CYCLE_LENGTH,
  SIGN_IN_CYCLE_REWARDS,
} from '../utils/checkin-helpers.js'
import { buildResponseSchema } from '../utils/api-schemas.js'

// =============================================================================
// Zod schemas
// =============================================================================

const signInHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  yearMonth: z.transform(emptyToUndefined).pipe(
    z
      .string()
      .regex(/^\d{4}-\d{2}$/, 'yearMonth 格式应为 YYYY-MM')
      .optional(),
  ),
})

/** 智汇值账户对外摘要（单位：分；1 智汇值 = 100 分）。 */
function creditSummary(points: Awaited<ReturnType<typeof ensureDailyCreditRow>>) {
  return {
    balanceCents: points.points,
    dailyCents: points.dailyPoints,
    dailyDate: points.dailyPointsDate,
    reservedCents: points.reservedPoints,
    availableCents: availableOf(points),
    totalEarnedCents: points.totalEarned,
    totalSpentCents: points.totalSpent,
    level: points.level,
    experience: points.experience,
  }
}

// =============================================================================
// 路由（前缀 /api/zhihui-value，所有端点需登录）
// =============================================================================

export const gamificationRoutes: FastifyPluginAsync = async (server) => {
  // 统一鉴权：所有端点需登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      request.log.error({ err: e }, 'gamification auth failed')
      return reply
        .status(statusCode)
        .send(
          error(statusCode, statusCode < 500 ? '操作失败,请稍后重试' : '服务暂时不可用,请稍后重试'),
        )
    }
  })

  // GET /leaderboard — 智汇值排行榜（前 100，含用户信息）
  server.get('/leaderboard', async (_request, reply) => {
    const list = await findLeaderboard(100)
    return reply.send(success({ list }))
  })

  // POST /checkin — 每日签到（检查今日是否已签到、计算连续天数、发放智汇值奖励、记录流水）
  const signInHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.userId!
    const today = todayString()
    const existing = await findTodaySignIn(userId, today)
    if (existing) {
      return reply.status(409).send(error(409, '今日已签到'))
    }
    const consecutiveDays = await calculateConsecutiveDays(userId, today)
    const rewardPoints = calcSignInReward(consecutiveDays)
    try {
      // 签到记录 + 发智汇值写入同一事务：发奖失败则签到一并回滚
      const { record, points } = await signInWithPoints(
        { userId, signInDate: today, consecutiveDays, rewardPoints },
        '每日签到奖励',
      )
      return reply.status(201).send(success({ record, points: creditSummary(points) }))
    } catch (err) {
      const code =
        typeof (err as { code?: unknown })?.code === 'string'
          ? (err as { code?: string }).code
          : undefined
      if (code === '23505' || /unique|duplicate/i.test(String((err as Error)?.message ?? ''))) {
        return reply.status(409).send(error(409, '今日已签到'))
      }
      throw err
    }
  }

  server.post(
    '/checkin',
    {
      schema: {
        summary: '每日签到',
        tags: ['zhihui-value'],
        response: {
          201: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          401: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
          409: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
        },
      },
    },
    signInHandler,
  )

  // GET /checkin/today — 今日签到状态（合并 Web 周历与移动端 CheckInInfo 两套字段，单一真源）
  server.get('/checkin/today', async (request, reply) => {
    const userId = request.userId!
    const today = todayString()
    const record = await findTodaySignIn(userId, today)
    const signedIn = !!record
    let consecutiveDays = 0
    if (record) {
      consecutiveDays = record.consecutiveDays
    } else {
      const yesterday = shiftDate(today, -1)
      const yesterdayRecord = await findSignInRecord(userId, yesterday)
      consecutiveDays = yesterdayRecord?.consecutiveDays ?? 0
    }
    const todayReward = signedIn ? record!.rewardPoints : calcSignInReward(consecutiveDays + 1)
    const cycleDay = signInCycleDay(signedIn ? consecutiveDays : consecutiveDays + 1)
    const [totals] = await db
      .select({
        totalDays: sql<number>`count(*)::int`,
        monthlyDays: sql<number>`(count(*) filter (where cast(${signInRecords.signInDate} as text) like ${today.slice(0, 7) + '%'}))::int`,
      })
      .from(signInRecords)
      .where(eq(signInRecords.userId, userId))
    const weekStart = shiftDate(today, -6)
    const recentRecords = await findRecentSignInRecords(userId, weekStart, today)
    const recordMap = new Map(recentRecords.map((r) => [r.signInDate, r]))
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = shiftDate(weekStart, i)
      const r = recordMap.get(date)
      const d = new Date(date + 'T00:00:00Z')
      const reward =
        r?.rewardPoints ??
        calcSignInReward(
          date === today
            ? consecutiveDays + 1
            : Math.max(1, consecutiveDays - (6 - i)),
        )
      return { date, day: d.getUTCDay(), reward, signed: !!r }
    })
    return reply.send(
      success({
        date: today,
        signedIn,
        consecutiveDays,
        todayReward,
        cycleDay,
        cycleLength: SIGN_IN_CYCLE_LENGTH,
        cycleRewards: [...SIGN_IN_CYCLE_REWARDS],
        week,
        record,
        todaySigned: signedIn,
        streak: consecutiveDays,
        totalDays: totals?.totalDays ?? 0,
        monthlyDays: totals?.monthlyDays ?? 0,
        calendar: week.map(({ date, signed, reward }) => ({ date, signed, reward })),
      }),
    )
  })

  // GET /checkin/history — 签到历史（分页，按月查询）
  server.get('/checkin/history', async (request, reply) => {
    const userId = request.userId!
    const parsed = signInHistoryQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, yearMonth } = parsed.data
    const { list, total } = await findSignInHistory({ userId, page, pageSize, yearMonth })
    return reply.send(success({ list, total, page, pageSize }))
  })

  // GET /levels — 所有等级定义
  server.get(
    '/levels',
    {
      schema: {
        summary: '获取所有等级定义',
        tags: ['zhihui-value'],
        response: buildResponseSchema(401),
      },
    },
    async (_request, reply) => {
      const list = await findLevels()
      return reply.send(success({ list }))
    },
  )

  // GET /levels/current — 当前用户等级信息 + 下一等级进度 + 智汇值账户摘要
  server.get('/levels/current', async (request, reply) => {
    const userId = request.userId!
    const points = await ensureDailyCreditRow(userId)
    const grantPoints = await resolveDailyGrantPoints(userId)
    const info = await findCurrentLevel(points.experience)
    return reply.send(
      success({
        ...info,
        ...creditSummary(points),
        dailyCredit: dailyCreditStateOf(points, new Date(), grantPoints),
      }),
    )
  })
}
