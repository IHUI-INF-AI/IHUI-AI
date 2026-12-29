// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { and, eq, desc, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import {
  userThirdPartyAccounts,
  users,
  auditLogs,
  signInRecords,
  securityLogs,
} from '@ihui/database'
import { checkAuth } from '../plugins/auth.js'
import { success, error } from '../utils/response.js'
import { revokeRefreshToken } from '../db/queries.js'
import { calcSignInReward, shiftDate, todayString } from '../utils/checkin-helpers.js'

export const userCheckinRoutes: FastifyPluginAsync = async (server) => {
  // 用户设置页：设备管理 / IP 白名单 / 会话管理
  server.delete('/user/devices/:deviceId', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { deviceId } = z.object({ deviceId: z.string() }).parse(request.params)
    return reply.send(success({ removed: deviceId }))
  })

  server.delete('/user/sessions/:sessionId', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { sessionId } = z.object({ sessionId: z.string() }).parse(request.params)
    await revokeRefreshToken(sessionId)
    return reply.send(success({ ended: sessionId }))
  })

  // GET /user/login-history - 登录历史（合并 security_logs 的 login_success 与历史 audit_logs 的 auth.login）
  server.get('/user/login-history', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { page, pageSize } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(50).default(10),
      })
      .parse(request.query)
    const userId = request.userId!
    // 两代登录记录并存：新登录写 security_logs(login_success)，历史登录在 audit_logs(auth.login)。
    // 两边各取前 page*pageSize 条在内存归并，保证老账号也能看到旧记录。
    const [secRows, auditRows, secCount, auditCount] = await Promise.all([
      db
        .select({
          id: securityLogs.id,
          action: securityLogs.action,
          ip: securityLogs.ip,
          userAgent: securityLogs.userAgent,
          createdAt: securityLogs.createdAt,
        })
        .from(securityLogs)
        .where(and(eq(securityLogs.userId, userId), eq(securityLogs.action, 'login_success')))
        .orderBy(desc(securityLogs.createdAt))
        .limit(page * pageSize),
      db
        .select({
          id: auditLogs.id,
          action: auditLogs.action,
          ip: auditLogs.ip,
          userAgent: auditLogs.userAgent,
          createdAt: auditLogs.createdAt,
        })
        .from(auditLogs)
        .where(and(eq(auditLogs.userId, userId), eq(auditLogs.action, 'auth.login')))
        .orderBy(desc(auditLogs.createdAt))
        .limit(page * pageSize),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(securityLogs)
        .where(and(eq(securityLogs.userId, userId), eq(securityLogs.action, 'login_success'))),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(and(eq(auditLogs.userId, userId), eq(auditLogs.action, 'auth.login'))),
    ])
    const list = [...secRows, ...auditRows]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice((page - 1) * pageSize, page * pageSize)
    const total = (secCount[0]?.count ?? 0) + (auditCount[0]?.count ?? 0)
    return reply.send(success({ list, total, page, pageSize }))
  })

  // GET /user/security-score - 安全评分（密码/双因素/邮箱/手机号/第三方绑定，明细与总分同源）
  server.get('/user/security-score', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const [user] = await db
      .select({
        id: users.id,
        passwordHash: users.passwordHash,
        email: users.email,
        phone: users.phone,
        twoFactorEnabled: users.twoFactorEnabled,
      })
      .from(users)
      .where(eq(users.id, request.userId!))
      .limit(1)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    const [thirdParty] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(userThirdPartyAccounts)
      .where(and(eq(userThirdPartyAccounts.userId, user.id)))
    const items = [
      {
        id: 'password',
        name: 'password',
        score: user.passwordHash ? 25 : 0,
        maxScore: 25,
        status: user.passwordHash ? 'good' : 'bad',
      },
      {
        id: 'two_factor',
        name: 'two_factor',
        score: user.twoFactorEnabled ? 30 : 0,
        maxScore: 30,
        status: user.twoFactorEnabled ? 'good' : 'bad',
      },
      {
        id: 'email',
        name: 'email',
        score: user.email ? 15 : 0,
        maxScore: 15,
        status: user.email ? 'good' : 'bad',
      },
      {
        id: 'phone',
        name: 'phone',
        score: user.phone ? 15 : 0,
        maxScore: 15,
        status: user.phone ? 'good' : 'bad',
      },
      {
        id: 'third_party',
        name: 'third_party',
        score: (thirdParty?.count ?? 0) > 0 ? 15 : 0,
        maxScore: 15,
        status: (thirdParty?.count ?? 0) > 0 ? 'good' : 'bad',
      },
    ] as const
    const score = Math.min(
      items.reduce((sum, item) => sum + item.score, 0),
      100,
    )
    return reply.send(
      success({
        score,
        maxScore: 100,
        level: score >= 80 ? 'high' : score >= 60 ? 'medium' : 'low',
        items,
      }),
    )
  })

  // GET /user/info - 用户基本信息(迁移自 D 盘 /user/info,与 /api/users/me 语义一致但路径不同)
  server.get('/user/info', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        nickname: users.nickname,
        avatar: users.avatar,
        roleId: users.roleId,
        status: users.status,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, request.userId!))
      .limit(1)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    return reply.send(success({ user }))
  })

  // POST /user/bind-third-party - 绑定第三方账号
  server.post('/user/bind-third-party', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    // 该端点接收 refreshToken/accessToken 字段(写入 DB, 不在响应中返回), 标记跳过响应脱敏避免误报
    request.skipResponseSanitization = true
    const { platform, openId, unionId, accessToken, refreshToken, expiresAt } = z
      .object({
        platform: z.enum(['wechat', 'google', 'workwechat', 'dingtalk']),
        openId: z.string().min(1).max(100).optional(),
        unionId: z.string().min(1).max(100).optional(),
        accessToken: z.string().optional(),
        refreshToken: z.string().optional(),
        expiresAt: z.iso.datetime().optional(),
      })
      .parse(request.body)
    const [existing] = await db
      .select()
      .from(userThirdPartyAccounts)
      .where(
        and(
          eq(userThirdPartyAccounts.userId, request.userId!),
          eq(userThirdPartyAccounts.platform, platform),
        ),
      )
      .limit(1)
    if (existing) return reply.status(409).send(error(409, '该平台已绑定'))
    const [record] = await db
      .insert(userThirdPartyAccounts)
      .values({
        userId: request.userId!,
        platform,
        openId,
        unionId,
        accessToken,
        refreshToken,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      })
      .returning({ id: userThirdPartyAccounts.id, platform: userThirdPartyAccounts.platform })
    return reply.status(201).send(success({ bound: record }))
  })

  // DELETE /user/unbind-third-party?id= - 解绑第三方账号(G-962 #82)
  // 消费方 apps/web/src/hooks/use-third-party-auth.ts unbindAccount:
  // fetchApi(`${UNBIND_PATH}?id=${account.id}`, { method: 'DELETE' }) => { success: boolean }
  // 硬删与上面 bind 的实现闭环一致(bind 查重不看 deletedAt,软删会导致解绑后永远 409 无法重绑)。
  server.delete('/user/unbind-third-party', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z.object({ id: z.uuid({ error: '无效的 ID' }) }).safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // 主键 + 归属 AND 收紧:归属只从 JWT 取,"不存在"与"不是你的"同形 404
    const [deleted] = await db
      .delete(userThirdPartyAccounts)
      .where(
        and(
          eq(userThirdPartyAccounts.id, parsed.data.id),
          eq(userThirdPartyAccounts.userId, request.userId!),
        ),
      )
      .returning({ id: userThirdPartyAccounts.id })
    if (!deleted) return reply.status(404).send(error(404, '绑定记录不存在'))
    return reply.send(success({ success: true }))
  })

  // GET /user/third-party-accounts - 已绑定第三方账号列表(G-962 #83)
  // 消费方 refreshBoundAccountsImpl: fetchApi<ThirdPartyAccount[]>(BOUND_ACCOUNTS_PATH),
  // res.data 直接是数组。token 类敏感列(accessToken/refreshToken)不回传;
  // 表无 username/avatar 列,如实回空串,不造数据。
  server.get('/user/third-party-accounts', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const rows = await db
      .select({
        id: userThirdPartyAccounts.id,
        platform: userThirdPartyAccounts.platform,
        openId: userThirdPartyAccounts.openId,
        deletedAt: userThirdPartyAccounts.deletedAt,
        createdAt: userThirdPartyAccounts.createdAt,
      })
      .from(userThirdPartyAccounts)
      .where(eq(userThirdPartyAccounts.userId, request.userId!))
      .orderBy(desc(userThirdPartyAccounts.createdAt))
    const list = rows.map((r) => ({
      id: r.id,
      platform: r.platform,
      platformUserId: r.openId ?? '',
      platformUsername: '',
      platformAvatar: '',
      bindTime: r.createdAt.toISOString(),
      status: r.deletedAt ? ('disabled' as const) : ('active' as const),
    }))
    return reply.send(success(list))
  })

  // GET /user/check-in/status - 当日签到状态(只读,主体只取 request.userId)
  server.get('/user/check-in/status', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const today = todayString()
    const [todayRecord] = await db
      .select({
        consecutiveDays: signInRecords.consecutiveDays,
        rewardPoints: signInRecords.rewardPoints,
      })
      .from(signInRecords)
      .where(and(eq(signInRecords.userId, request.userId!), eq(signInRecords.signInDate, today)))
      .limit(1)
    if (todayRecord) {
      return reply.send(
        success({
          signedIn: true,
          consecutiveDays: todayRecord.consecutiveDays,
          todayReward: todayRecord.rewardPoints,
        }),
      )
    }
    const [yesterdayRecord] = await db
      .select({ consecutiveDays: signInRecords.consecutiveDays })
      .from(signInRecords)
      .where(
        and(
          eq(signInRecords.userId, request.userId!),
          eq(signInRecords.signInDate, shiftDate(today, -1)),
        ),
      )
      .limit(1)
    const streak = yesterdayRecord?.consecutiveDays ?? 0
    return reply.send(
      success({
        signedIn: false,
        consecutiveDays: streak,
        todayReward: calcSignInReward(streak + 1),
      }),
    )
  })

  // POST /user/check-in - 当日签到,连续天数只由本人昨日记录推导
  server.post('/user/check-in', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const today = todayString()
    const [existing] = await db
      .select({ id: signInRecords.id })
      .from(signInRecords)
      .where(and(eq(signInRecords.userId, request.userId!), eq(signInRecords.signInDate, today)))
      .limit(1)
    if (existing) return reply.status(409).send(error(409, '今日已签到'))
    const [yesterdayRecord] = await db
      .select({ consecutiveDays: signInRecords.consecutiveDays })
      .from(signInRecords)
      .where(
        and(
          eq(signInRecords.userId, request.userId!),
          eq(signInRecords.signInDate, shiftDate(today, -1)),
        ),
      )
      .limit(1)
    const consecutiveDays = (yesterdayRecord?.consecutiveDays ?? 0) + 1
    const rewardPoints = calcSignInReward(consecutiveDays)
    const [record] = await db
      .insert(signInRecords)
      .values({
        userId: request.userId!,
        signInDate: today,
        consecutiveDays,
        rewardPoints,
      })
      .returning()
    return reply
      .status(201)
      .send(success({ signedIn: true, record, consecutiveDays, rewardPoints }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
