// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, sql, desc, and, inArray } from 'drizzle-orm'
import { dbRead } from '../db/index.js'
import {
  commissionFlows,
  withdrawalFlows,
  users,
  systemConfigs,
  userAuthInfo,
} from '@ihui/database'
import {
  listCommissionFlows,
  listDistributionOrders,
  listSubordinates,
  listTeamMembers,
  getTeamMember,
  teamCenter,
  availableWithdrawal,
  applyWithdrawal,
  listWithdrawals,
} from '../db/commission-queries.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import { authenticate } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { config } from '../config/index.js'
import { buildInviteRegisterPath } from '@ihui/shared'
import { notInternalUserSql } from '../services/external-business-scope.js'

export const distributionRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request, reply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      return reply.status(statusCode).send(error(statusCode, '操作失败,请稍后重试'))
    }
  })

  // GET /distribution/overview — 分销概览(超集:合并 commission-routes 的 availableCommission + distribution 的 inviteCode/level)
  server.get('/distribution/overview', async (request, reply) => {
    const userId = request.userId!
    const [userRow] = await dbRead
      .select({ inviteCode: users.inviteCode, level: users.level })
      .from(users)
      .where(eq(users.id, userId))

    const [totalRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)` })
      .from(commissionFlows)
      .where(eq(commissionFlows.beneficiaryId, userId))

    const [pendingRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)` })
      .from(commissionFlows)
      .where(sql`${commissionFlows.beneficiaryId} = ${userId} AND ${commissionFlows.status} = 1`)

    const [withdrawnRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${withdrawalFlows.amount}), 0)` })
      .from(withdrawalFlows)
      .where(sql`${withdrawalFlows.userId} = ${userId} AND ${withdrawalFlows.status} = 2`)

    // 合并 commission-routes.ts 的 availableCommission(可提现余额)
    const available = await availableWithdrawal(userId)

    // 总邀请数(users.parentId = 当前用户)与活跃数(status=1),与 /distribution/stats 口径一致
    const [invitedRow] = await dbRead
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.parentId, userId))
    const [activeRow] = await dbRead
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.parentId, userId), eq(users.status, 1)))

    // 推广订单数:commission_flows 去重非空 orderId(每行关联一个订单,一个订单可能多笔佣金)
    const [orderRow] = await dbRead
      .select({
        total: sql<number>`count(distinct ${commissionFlows.orderId})::int`,
      })
      .from(commissionFlows)
      .where(
        sql`${commissionFlows.beneficiaryId} = ${userId} AND ${commissionFlows.orderId} IS NOT NULL`,
      )

    return reply.send(
      success({
        totalCommission: Number(totalRow?.total ?? 0),
        availableCommission: available,
        pendingCommission: Number(pendingRow?.total ?? 0),
        withdrawnCommission: Number(withdrawnRow?.total ?? 0),
        inviteCode: userRow?.inviteCode ?? null,
        level: userRow?.level ?? 0,
        invitedCount: invitedRow?.total ?? 0,
        activeCount: activeRow?.total ?? 0,
        orderCount: Number(orderRow?.total ?? 0),
      }),
    )
  })

  // GET /operator/data-card — 小程序分销页顶部的运营数据卡(原路径从未注册,页面恒空)
  // 只读聚合;今日/本月按 Asia/Shanghai 自然日切,累计为全量。
  server.get('/operator/data-card', async (request, reply) => {
    const userId = request.userId!
    const dayStart = sql`date_trunc('day', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'`
    const monthStart = sql`date_trunc('month', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai'`

    const [[profile], [auth], [flowStats], [inviteStats]] = await Promise.all([
      dbRead
        .select({ avatar: users.avatar, nickname: users.nickname, level: users.level })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1),
      dbRead
        .select({ authStatus: userAuthInfo.authStatus })
        .from(userAuthInfo)
        .where(eq(userAuthInfo.userUuid, userId))
        .limit(1),
      dbRead
        .select({
          sumEarnings: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)`,
          sumOrders: sql<number>`count(distinct ${commissionFlows.orderId})::int`,
          dayEarnings: sql<number>`coalesce(sum(${commissionFlows.amount}) filter (where ${commissionFlows.createdAt} >= ${dayStart}), 0)`,
          dayOrders: sql<number>`count(distinct ${commissionFlows.orderId}) filter (where ${commissionFlows.createdAt} >= ${dayStart})::int`,
          monthEarnings: sql<number>`coalesce(sum(${commissionFlows.amount}) filter (where ${commissionFlows.createdAt} >= ${monthStart}), 0)`,
          monthOrders: sql<number>`count(distinct ${commissionFlows.orderId}) filter (where ${commissionFlows.createdAt} >= ${monthStart})::int`,
        })
        .from(commissionFlows)
        .where(eq(commissionFlows.beneficiaryId, userId)),
      dbRead
        .select({
          sumInvites: sql<number>`count(*)::int`,
          dayInvites: sql<number>`count(*) filter (where ${users.createdAt} >= ${dayStart})::int`,
          monthInvites: sql<number>`count(*) filter (where ${users.createdAt} >= ${monthStart})::int`,
        })
        .from(users)
        .where(eq(users.parentId, userId)),
    ])

    return reply.send(
      success({
        avatar: profile?.avatar ?? null,
        nickname: profile?.nickname ?? null,
        verified: auth?.authStatus === 'approved',
        stats: {
          dayEarnings: Number(flowStats?.dayEarnings ?? 0),
          dayOrders: flowStats?.dayOrders ?? 0,
          dayInvites: inviteStats?.dayInvites ?? 0,
          monthEarnings: Number(flowStats?.monthEarnings ?? 0),
          monthOrders: flowStats?.monthOrders ?? 0,
          monthInvites: inviteStats?.monthInvites ?? 0,
          sumEarnings: Number(flowStats?.sumEarnings ?? 0),
          sumOrders: flowStats?.sumOrders ?? 0,
          sumInvites: inviteStats?.sumInvites ?? 0,
        },
      }),
    )
  })

  // GET /distribution/invited-users — 邀请用户列表(向后兼容:不传分页返回全部,传分页则分页查)
  server.get('/distribution/invited-users', async (request, reply) => {
    const userId = request.userId!
    const { page, pageSize } = z
      .object({
        page: z.coerce.number().int().min(1).optional(),
        pageSize: z.coerce.number().int().min(1).max(100).optional(),
      })
      .parse(request.query ?? {})

    // 走 listSubordinates 复用分页查询封装(与 commission-routes 一致)
    if (page && pageSize) {
      const result = await listSubordinates(userId, page, pageSize)
      return reply.send(success({ list: result.items, total: result.total, page, pageSize }))
    }

    // 未传分页:返回全部(保持 miniapp-taro/mobile-rn 现有行为兼容)
    const list = await dbRead
      .select({
        id: users.id,
        username: users.username,
        nickname: users.nickname,
        avatar: users.avatar,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.parentId, userId))
      .orderBy(desc(users.createdAt))

    return reply.send(success({ list, total: list.length }))
  })

  // GET /distribution/tree — 分销层级树(递归 3 层)
  server.get('/distribution/tree', async (request, reply) => {
    const userId = request.userId!

    // 第 1 层:直接下级
    const level1 = await dbRead
      .select({
        id: users.id,
        username: users.username,
        nickname: users.nickname,
        avatar: users.avatar,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.parentId, userId))
      .orderBy(desc(users.createdAt))

    // 第 2 层:下下级
    const level1Ids = level1.map((u) => u.id)
    const level2Map: Record<string, typeof level1> = {}
    if (level1Ids.length > 0) {
      const level2 = await dbRead
        .select({
          id: users.id,
          username: users.username,
          nickname: users.nickname,
          avatar: users.avatar,
          createdAt: users.createdAt,
          parentId: users.parentId,
        })
        .from(users)
        // 2026-07-21 安全审计加固:用 Drizzle 参数化 inArray 替代 sql.raw 字符串拼接,
        // 消除 SQL 注入隐患(虽然 level1Ids 来自 DB 查询,本身是 UUID,
        // 但 sql.raw 模式是反模式,若上游某天被替换为用户输入则直接 RCE)
        .where(inArray(users.parentId, level1Ids))
        .orderBy(desc(users.createdAt))
      for (const u of level2) {
        const pid = u.parentId!
        if (!level2Map[pid]) level2Map[pid] = []
        level2Map[pid].push(u)
      }
    }

    // 第 3 层:下下下级
    const level2Ids = Object.values(level2Map)
      .flat()
      .map((u) => u.id)
    const level3Map: Record<string, typeof level1> = {}
    if (level2Ids.length > 0) {
      const level3 = await dbRead
        .select({
          id: users.id,
          username: users.username,
          nickname: users.nickname,
          avatar: users.avatar,
          createdAt: users.createdAt,
          parentId: users.parentId,
        })
        .from(users)
        // 2026-07-21 安全审计加固:同上,参数化 inArray
        .where(inArray(users.parentId, level2Ids))
        .orderBy(desc(users.createdAt))
      for (const u of level3) {
        const pid = u.parentId!
        if (!level3Map[pid]) level3Map[pid] = []
        level3Map[pid].push(u)
      }
    }

    // 组装树结构
    const tree = level1.map((l1) => ({
      ...l1,
      level: 1,
      children: (level2Map[l1.id] ?? []).map((l2) => ({
        ...l2,
        level: 2,
        children: level3Map[l2.id] ?? [],
      })),
    }))

    return reply.send(success({ tree, totalLevels: 3 }))
  })

  // GET /distribution/stats — 分销统计数据
  server.get('/distribution/stats', async (request, reply) => {
    const userId = request.userId!

    // 总邀请数
    const [invitedRow] = await dbRead
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(eq(users.parentId, userId))

    // 活跃数(status=1)
    const [activeRow] = await dbRead
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(and(eq(users.parentId, userId), eq(users.status, 1)))

    // 佣金总额
    const [commissionRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)` })
      .from(commissionFlows)
      .where(eq(commissionFlows.beneficiaryId, userId))

    // 提现总额(已完成 status=2)
    const [withdrawnRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${withdrawalFlows.amount}), 0)` })
      .from(withdrawalFlows)
      .where(and(eq(withdrawalFlows.userId, userId), eq(withdrawalFlows.status, 2)))

    return reply.send(
      success({
        totalInvited: invitedRow?.total ?? 0,
        activeInvited: activeRow?.total ?? 0,
        totalCommission: Number(commissionRow?.total ?? 0),
        totalWithdrawn: Number(withdrawnRow?.total ?? 0),
      }),
    )
  })

  // GET /distribution/commission-rates — 佣金比例配置(从 system_configs 读取)
  server.get('/distribution/commission-rates', async (_request, reply) => {
    const rows = await dbRead
      .select()
      .from(systemConfigs)
      .where(eq(systemConfigs.category, 'distribution'))
      .orderBy(desc(systemConfigs.createdAt))

    const rates: Record<string, string> = {}
    for (const row of rows) {
      rates[row.key] = row.value
    }
    return reply.send(success({ rates, count: rows.length }))
  })

  // GET /distribution/levels — 分销等级列表
  server.get('/distribution/levels', async (_request, reply) => {
    // 从 system_configs 读取分销等级配置(category=distribution_level)
    const rows = await dbRead
      .select()
      .from(systemConfigs)
      .where(eq(systemConfigs.category, 'distribution_level'))
      .orderBy(desc(systemConfigs.createdAt))

    const levels = rows.map((row, idx) => ({
      level: idx + 1,
      name: row.key,
      threshold: row.value,
      description: row.description ?? '',
    }))

    return reply.send(success({ levels, count: levels.length }))
  })

  // GET /distribution/withdrawals — 当前用户提现记录列表
  server.get('/distribution/withdrawals', async (request, reply) => {
    const userId = request.userId!
    const { page, pageSize, status } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        status: z
          .transform((v) => (v === undefined || v === '' ? undefined : Number(v)))
          .pipe(z.number().int().min(0).max(3).optional()),
      })
      .parse(request.query)

    const conditions = [eq(withdrawalFlows.userId, userId)]
    if (status !== undefined) conditions.push(eq(withdrawalFlows.status, status))

    const offset = (page - 1) * pageSize
    const list = await dbRead
      .select({
        id: withdrawalFlows.id,
        amount: withdrawalFlows.amount,
        originalAmount: withdrawalFlows.originalAmount,
        fee: withdrawalFlows.fee,
        status: withdrawalFlows.status,
        method: withdrawalFlows.method,
        rejectReason: withdrawalFlows.rejectReason,
        processedAt: withdrawalFlows.processedAt,
        createdAt: withdrawalFlows.createdAt,
      })
      .from(withdrawalFlows)
      .where(and(...conditions))
      .orderBy(desc(withdrawalFlows.createdAt))
      .limit(pageSize)
      .offset(offset)

    const [countRow] = await dbRead
      .select({ total: sql<number>`count(*)::int` })
      .from(withdrawalFlows)
      .where(and(...conditions))

    return reply.send(
      success({
        list,
        total: countRow?.total ?? 0,
        page,
        pageSize,
      }),
    )
  })

  // POST /distribution/withdraw — 发起提现申请
  server.post('/distribution/withdraw', async (request, reply) => {
    const userId = request.userId!
    // 2FA step-up 闸：已开 2FA 的账号，敏感操作前须有窗内二次验证（会话被窃 ⇒ 拿不到凭据）
    const stepUp = await requireStepUpForTwoFactorUser({ userId, redis: request.server.redis })
    if (!stepUp.ok) {
      return reply
        .status(401)
        .send(
          error(
            401,
            stepUp.code === 'STEP_UP_REQUIRED'
              ? '该操作需要二次验证：请先调用 POST /auth/2fa/step-up 提交当前 TOTP 验证码（5 分钟内有效）'
              : '暂时无法确认该账号的两步验证状态，请稍后重试',
            stepUp.code,
          ),
        )
    }
    const body = z
      .object({
        amount: z.number().positive('提现金额必须大于 0'),
        method: z.string().max(16).optional(),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }

    // 校验可提现余额(与 overview 展示的 availableCommission 同源:
    // 活跃佣金 status=1 - 已提现 - 待处理提现;原实现误用 status=2 恒空导致可提现恒 0,已修复)
    const available = await availableWithdrawal(userId)
    if (body.data.amount > available) {
      return reply.status(400).send(error(400, '可提现余额不足'))
    }

    // 创建提现申请(status=0 待审核)
    // P0 资金安全(F-61):必须走 applyWithdrawal —— 在同一事务内原子冻结
    // (token_quantity -= actualAmount / frozen_quantity += actualAmount)、按 2% 收取手续费
    // 并生成 partnerTradeNo,与 payment-extended 回调侧「成功只释放冻结 / 失败退还并释放」
    // 严格配套。原实现只插流水不冻结不扣款:成功回调把 frozen 扣成负数,失败回调凭空铸币,
    // 且申请期间余额未锁定可并发超额挂单。
    let withdrawal
    try {
      withdrawal = await applyWithdrawal(
        {
          userId,
          amount: body.data.amount,
          method: body.data.method ?? 'bank',
          accountInfo: {},
        },
        request.userId ?? null,
      )
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 500
      if (statusCode >= 500) request.log.error({ err: e }, 'distribution withdraw failed')
      return reply
        .status(statusCode)
        .send(error(statusCode, statusCode < 500 ? (e as Error).message : '操作失败,请稍后重试'))
    }
    return reply.status(201).send(success({ withdrawal }))
  })

  // ============================================================================
  // 以下 4 个端点迁移自 user/commission-routes.ts(2026-07-25 P1-1 命名统一)
  // 路径 /commission/* → /distribution/*,前端零改动,后端合并到单一前缀
  // ============================================================================

  // GET /distribution/invite-info — 邀请信息(从 commission-routes 迁移)
  server.get('/distribution/invite-info', async (request, reply) => {
    const [userRow, team] = await Promise.all([
      dbRead
        .select({ inviteCode: users.inviteCode })
        .from(users)
        .where(eq(users.id, request.userId!))
        .limit(1)
        .then((rows) => rows[0]),
      teamCenter(request.userId!),
    ])
    const inviteCode = userRow?.inviteCode ?? request.userId!.slice(0, 8).toLowerCase()
    const base = config.PUBLIC_BASE_URL.replace(/\/+$/, '') || 'https://www.aizhs.top'
    return reply.send(
      success({
        inviteCode,
        inviteUrl: `${base}${buildInviteRegisterPath(inviteCode)}`,
        inviteCount: team.totalInvitees,
        vipInvitees: team.vipInvitees,
        monthNew: team.monthNew,
      }),
    )
  })

  // GET /distribution/orders — 我的分销订单(小程序「分销-我的订单」页的数据源)
  //
  // 为什么现在才注册:`listDistributionOrders` 早在 2026-10-25 就为这个页面补建好了
  // (见 db/commission-queries.ts 该函数上方那段口径注释),但**从未挂到任何路由上**
  // (现读:全仓只有定义、零调用)。小程序那页一直在调 GET /distribution/orders,
  // 而 routes/distribution.ts 里没有它 ⇒ 恒 404,页面 catch 把 404 吞成"暂无订单",
  // 用户以为自己没有分销订单。这里把已有的查询接上,不新造口径:
  //  · 主体只取 request.userId(beneficiaryId),不接受客户端传的 userId(§5 认证≠授权);
  //  · status 是**订单状态过滤**(tab 用),与 withdrawal 一样由前端按需传;
  //  · 金额单位是分,端上 formatPrice 统一转元,这里不二次换算。
  server.get('/distribution/orders', async (request, reply) => {
    const parsed = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        status: z.string().trim().min(1).optional(),
      })
      .safeParse(request.query ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, status } = parsed.data
    const result = await listDistributionOrders(request.userId!, page, pageSize, status)
    return reply.send(success({ list: result.items, total: result.total, page, pageSize }))
  })

  // GET /distribution/list — 佣金流水列表(从 commission-routes 迁移)
  server.get('/distribution/list', async (request, reply) => {
    const { page, pageSize } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .parse(request.query ?? {})
    const result = await listCommissionFlows(request.userId!, page, pageSize)
    return reply.send(success({ list: result.items, total: result.total, page, pageSize }))
  })

  // GET /distribution/withdraw-list — 提现记录列表(补建:原 api-client 调用 404)
  server.get('/distribution/withdraw-list', async (request, reply) => {
    const userId = request.userId!
    const { page, pageSize } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .parse(request.query ?? {})
    const result = await listWithdrawals(userId, page, pageSize)
    return reply.send(success({ list: result.items, total: result.total, page, pageSize }))
  })

  // GET /distribution/ranking — 分销排行(补建:原 api-client 调用 404)
  // 按累计佣金降序取 top N(简易版,后续可扩展为按周期/等级筛选)
  server.get('/distribution/ranking', async (request, reply) => {
    const { limit } = z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(10),
      })
      .parse(request.query ?? {})
    const rows = await dbRead
      .select({
        userId: commissionFlows.beneficiaryId,
        totalCommission: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)`,
      })
      .from(commissionFlows)
      .where(and(eq(commissionFlows.status, 1), notInternalUserSql(commissionFlows.beneficiaryId)))
      .groupBy(commissionFlows.beneficiaryId)
      .orderBy(sql`sum(${commissionFlows.amount}) desc`)
      .limit(limit)

    // 补充用户信息(昵称/头像)
    const userIds = rows.map((r) => r.userId).filter((id): id is string => typeof id === 'string')
    const userRows: Array<{ id: string; nickname: string | null; avatar: string | null }> = []
    if (userIds.length > 0) {
      const found = await dbRead
        .select({ id: users.id, nickname: users.nickname, avatar: users.avatar })
        .from(users)
        .where(inArray(users.id, userIds))
      userRows.push(...found)
    }
    const userMap = new Map(userRows.map((u) => [u.id, u]))

    const ranking = rows.map((r, idx) => {
      const u = r.userId ? userMap.get(r.userId) : undefined
      return {
        rank: idx + 1,
        userId: r.userId,
        nickname: u?.nickname ?? null,
        avatar: u?.avatar ?? null,
        totalCommission: Number(r.totalCommission),
        invitedCount: 0, // 简化:不查每人的 invitedCount(避免 N+1)
      }
    })

    return reply.send(success(ranking))
  })

  // ============================================================================
  // 分销团队(成员列表/详情,对齐 Uniapp distribution_personnel_list)
  // 路径 /distribution/team/*:TeamScreen/TeamDetailScreen 的 /team/* 历史调用
  // 经 fetchApi normalizeUrl 实际请求 /api/team/* 并不存在,统一迁移到本前缀。
  // ============================================================================

  // GET /distribution/team/stats — 团队统计(复用 teamCenter 聚合)
  server.get('/distribution/team/stats', async (request, reply) => {
    const team = await teamCenter(request.userId!)
    return reply.send(
      success({
        totalMembers: team.totalInvitees,
        activeMembers: team.vipInvitees,
        directCount: team.totalInvitees,
        indirectCount: 0,
        totalContribution: team.commissionTotal,
        vipInvitees: team.vipInvitees,
        monthNew: team.monthNew,
      }),
    )
  })

  // GET /distribution/team/members — 团队成员分页列表
  server.get('/distribution/team/members', async (request, reply) => {
    const { page, pageSize } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .parse(request.query ?? {})
    const result = await listTeamMembers(request.userId!, page, pageSize)
    const list = result.items.map((m) => ({
      id: m.id,
      nickname: m.nickname,
      avatar: m.avatar,
      level: m.isVip >= 1 ? 1 : 0,
      joinDate: m.createdAt.toISOString(),
      contribution: m.transactionVolume,
      status: 'active' as const,
      relation: 'direct' as const,
      transactionVolume: m.transactionVolume,
      commission: m.commission,
      orderNum: m.orderNum,
      phone: m.phone,
    }))
    return reply.send(success({ list, total: result.total, page, pageSize }))
  })

  // GET /distribution/team/members/:id — 成员详情(校验直推归属)
  server.get('/distribution/team/members/:id', async (request, reply) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(request.params ?? {})
    const m = await getTeamMember(request.userId!, id)
    if (!m) {
      return reply.send(success(null))
    }
    return reply.send(
      success({
        id: m.id,
        nickname: m.nickname,
        phone: m.phone,
        avatar: m.avatar,
        joinedAt: m.createdAt.toISOString(),
        transactionVolume: m.transactionVolume,
        commission: m.commission,
        orderNum: m.orderNum,
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
