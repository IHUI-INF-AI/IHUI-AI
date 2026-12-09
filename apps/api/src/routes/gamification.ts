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
  findPointTransactions,
  findLeaderboard,
  findTodaySignIn,
  findSignInRecord,
  findSignInHistory,
  findRecentSignInRecords,
  calculateConsecutiveDays,
  signInWithPoints,
  findLevels,
  findCurrentLevel,
  deductPermanentPoints,
  resolveDailyGrantPoints,
} from '../db/gamification-queries.js'
import { earnPoints } from '../services/points-service.js'
import { dailyCreditStateOf, availableOf } from '../services/daily-credits.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { calcSignInReward, todayString, shiftDate } from '../utils/checkin-helpers.js'
import { requireAdmin } from '../plugins/require-permission.js'

const TX_TYPE = ['earn', 'spend'] as const

// =============================================================================
// Zod schemas
// =============================================================================

const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: z.transform(emptyToUndefined).pipe(z.enum(TX_TYPE).optional()),
  source: z.transform(emptyToUndefined).pipe(z.string().max(32).optional()),
})
import { buildResponseSchema } from '../utils/api-schemas.js'

const pointsRecordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: z.transform(emptyToUndefined).pipe(z.enum(['all', 'earn', 'spend']).default('all')),
})

const adjustPointsSchema = z.object({
  userId: z.uuid({ error: '无效的用户 ID' }),
  amount: z
    .number()
    .int()
    .refine((v) => v !== 0, '调整积分数不能为 0'),
  description: z.string().max(255).optional(),
})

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

// =============================================================================
// 路由（前缀 /api，所有端点需登录）
// =============================================================================

export const gamificationRoutes: FastifyPluginAsync = async (server) => {
  // 统一鉴权：所有端点需登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      // BUG-25:异常原文只进服务端日志;对外一律通用文案,DB/内部异常文本不出仓。
      request.log.error({ err: e }, 'gamification auth failed')
      return reply
        .status(statusCode)
        .send(
          error(statusCode, statusCode < 500 ? '操作失败,请稍后重试' : '服务暂时不可用,请稍后重试'),
        )
    }
  })

  // GET /points - 当前用户积分信息
  server.get(
    '/points',
    {
      schema: {
        summary: '获取积分余额',
        tags: ['gamification'],
        response: buildResponseSchema(401),
      },
    },
    async (request, reply) => {
      const userId = request.userId!
      // 读余额前先对齐业务日:客户端打开积分页的第一眼就必须看到今天的 100,
      // 而不是昨天剩下的那点(跨日作废)。
      const points = await ensureDailyCreditRow(userId)
      const grantPoints = await resolveDailyGrantPoints(userId)
      return reply.send(success({ points, dailyCredit: dailyCreditStateOf(points, new Date(), grantPoints) }))
    },
  )

  // GET /points/transactions - 积分流水（分页 + type/source 筛选）
  server.get(
    '/points/transactions',
    {
      schema: {
        summary: '获取积分流水',
        tags: ['gamification'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            type: { type: 'string', enum: ['earn', 'spend'] },
            source: { type: 'string', maxLength: 32 },
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const userId = request.userId!
      const parsed = listTransactionsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, type, source } = parsed.data
      const { list, total } = await findPointTransactions({ userId, page, pageSize, type, source })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /points/records - 积分明细(G-962 批7 补后端,迁移自 D 盘历史死路径)
  // 与 /points/transactions 的差异:接受 type=all,并附带当前余额 balance。
  server.get(
    '/points/records',
    {
      schema: {
        summary: '获取积分明细',
        tags: ['gamification'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            type: { type: 'string', enum: ['all', 'earn', 'spend'], default: 'all' },
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const userId = request.userId!
      const parsed = pointsRecordsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, type } = parsed.data
      const [{ list, total }, points] = await Promise.all([
        findPointTransactions({ userId, page, pageSize, type: type === 'all' ? undefined : type }),
        ensureDailyCreditRow(userId),
      ])
      // balance 口径 = 永久余额 + 今日赠送剩余(与流水 balance_after、余额页一致)
      return reply.send(success({ list, total, page, pageSize, balance: availableOf(points) }))
    },
  )

  // POST /points/admin/adjust - 管理员调整用户积分（正数 earn / 负数 spend）
  // 统一走 requireAdmin:内联 roleId 判定会绕过 checkAdminTotpGate 与 requireActiveUser。
  server.post('/points/admin/adjust', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = adjustPointsSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { userId, amount, description } = parsed.data
    try {
      const result =
        amount > 0
          ? await earnPoints(userId, amount, 'admin', description)
          : // 扣减只扣永久余额,不碰当日赠送:走 spendPoints 会先花掉平台当天送的额度,
            // 惩罚第二天自动失效,且这笔还进不了 total_spent。
            await deductPermanentPoints({
              userId,
              amount: Math.abs(amount),
              source: 'admin',
              description,
            })
      return reply.send(success(result))
    } catch (e) {
      // 异常原文只进服务端日志;对外一律通用文案,DB/内部异常文本不出仓。
      request.log.error({ err: e }, 'points admin adjust failed')
      const msg = (e as Error).message
      const code = msg.includes('余额不足') ? 400 : 500
      return reply
        .status(code)
        .send(error(code, code === 400 ? '积分不足,无法扣减' : '操作失败,请稍后重试'))
    }
  })

  // GET /leaderboard - 积分排行榜（前 100，含用户信息）
  server.get('/leaderboard', async (_request, reply) => {
    const list = await findLeaderboard(100)
    return reply.send(success({ list }))
  })

  // POST /sign-in - 签到（检查今日是否已签到、计算连续天数、发放奖励、记录流水）
  // handler 提取为具名函数:/checkin 是同一逻辑的历史别名(小程序 pkg-user/check-in 与
  // RN CheckInScreen 都打 /checkin,三端共用 CheckInScreen 形状,见 G-978070)。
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
      // 签到记录 + 发积分写入同一事务（signInWithPoints 内部 db.transaction）：
      // 发积分失败则签到一并回滚，避免"已签到但永久丢积分"
      const { record, points } = await signInWithPoints(
        {
          userId,
          signInDate: today,
          consecutiveDays,
          rewardPoints,
        },
        '每日签到奖励',
      )
      return reply.status(201).send(success({ record, points }))
    } catch (err) {
      // 并发双击时 (userId, signInDate) 唯一约束兜底：唯一冲突转 409，而非 500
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
    '/sign-in',
    {
      schema: {
        summary: '每日签到',
        tags: ['gamification'],
        response: {
          201: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          409: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    signInHandler,
  )

  // POST /checkin - 签到别名(与 /sign-in 完全同逻辑;CheckInScreen 端点名)
  server.post('/checkin', signInHandler)

  // GET /sign-in/today - 今日签到状态(handler 共享给 /checkin/today 投影)
  const signInTodayHandler = async (request: FastifyRequest, reply: FastifyReply) => {
    const userId = request.userId!
    const today = todayString()
    const record = await findTodaySignIn(userId, today)
    const signedIn = !!record

    // 连续天数：已签到取 record，否则查昨日记录判断当前连续
    let consecutiveDays = 0
    if (record) {
      consecutiveDays = record.consecutiveDays
    } else {
      const yesterday = shiftDate(today, -1)
      const yesterdayRecord = await findSignInRecord(userId, yesterday)
      consecutiveDays = yesterdayRecord?.consecutiveDays ?? 0
    }

    // 今日奖励：已签到取 record.rewardPoints，否则按签到后连续天数预计算
    const todayReward = signedIn ? record!.rewardPoints : calcSignInReward(consecutiveDays + 1)

    // 周历：最近 7 天（今天往前 6 天 ~ 今天）
    const weekStart = shiftDate(today, -6)
    const weekEnd = shiftDate(today, 1) // 不含明天
    const recentRecords = await findRecentSignInRecords(userId, weekStart, weekEnd)
    const recordMap = new Map(recentRecords.map((r) => [r.signInDate, r]))
    const week = Array.from({ length: 7 }, (_, i) => {
      const date = shiftDate(weekStart, i)
      const r = recordMap.get(date)
      const d = new Date(date + 'T00:00:00Z')
      return {
        date,
        day: d.getUTCDay(),
        reward:
          r?.rewardPoints ??
          calcSignInReward(consecutiveDays - (6 - i) > 0 ? consecutiveDays - (6 - i) : 1),
        signed: !!r,
      }
    })

    return reply.send(success({ signedIn, consecutiveDays, todayReward, week, record }))
  }

  server.get(
    '/sign-in/today',
    {
      schema: {
        summary: '今日签到状态',
        tags: ['gamification'],
        response: buildResponseSchema(401),
      },
    },
    signInTodayHandler,
  )

  // GET /checkin/today - 今日签到状态别名(CheckInScreen CheckInInfo 形状)
  // {todaySigned, streak, totalDays, monthlyDays, todayReward, calendar} — 形状定义
  // 在 packages/types CheckInInfo,两端消费方(mobile-rn / miniapp)按它渲染。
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
    const calendar = Array.from({ length: 7 }, (_, i) => {
      const date = shiftDate(weekStart, i)
      const r = recordMap.get(date)
      return {
        date,
        signed: !!r,
        reward:
          r?.rewardPoints ??
          calcSignInReward(consecutiveDays - (6 - i) > 0 ? consecutiveDays - (6 - i) : 1),
      }
    })
    return reply.send(
      success({
        todaySigned: signedIn,
        streak: consecutiveDays,
        totalDays: totals?.totalDays ?? 0,
        monthlyDays: totals?.monthlyDays ?? 0,
        todayReward,
        calendar,
      }),
    )
  })

  // GET /sign-in/history - 签到历史（分页，按月查询）
  server.get('/sign-in/history', async (request, reply) => {
    const userId = request.userId!
    const parsed = signInHistoryQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, yearMonth } = parsed.data
    const { list, total } = await findSignInHistory({ userId, page, pageSize, yearMonth })
    return reply.send(success({ list, total, page, pageSize }))
  })

  // GET /levels - 所有等级定义
  server.get(
    '/levels',
    {
      schema: {
        summary: '获取所有等级定义',
        tags: ['gamification'],
        response: buildResponseSchema(401),
      },
    },
    async (_request, reply) => {
      const list = await findLevels()
      return reply.send(success({ list }))
    },
  )

  // GET /levels/current - 当前用户等级信息 + 下一等级进度
  server.get('/levels/current', async (request, reply) => {
    const userId = request.userId!
    // 同 /points:先对齐当日赠送,小程序会员页的“积分”就直接拿到含赠送的可用值。
    const points = await ensureDailyCreditRow(userId)
    const grantPoints = await resolveDailyGrantPoints(userId)
    const info = await findCurrentLevel(points.experience)
    return reply.send(
      success({ ...info, points, dailyCredit: dailyCreditStateOf(points, new Date(), grantPoints) }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
