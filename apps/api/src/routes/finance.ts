// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import {
  listCommissionFlows,
  commissionSummary,
  applyWithdrawal,
  approveWithdrawal,
  rejectWithdrawal,
  listWithdrawals,
  withdrawalSummary,
  availableWithdrawal,
  listSubordinates,
  teamCenter,
} from '../db/commission-queries.js'
import { orders } from '@ihui/database'
import { eq, and, desc, sql } from 'drizzle-orm'
import { db } from '../db/index.js'
import { LockAcquireError, LockReleaseError } from '../utils/distributed-lock.js'

export const financeRoutes: FastifyPluginAsync = async (server) => {
  const pageLimitQuery = z.object({
    // P1 修复(2026-08-06): 分页 limit 补上限,防恶意大分页拖垮数据库
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  })

  // ==========================================================================
  // 佣金
  // ==========================================================================

  server.get('/finance/commission/list', async (request, reply) => {
    await authenticate(request)
    const { page, limit } = pageLimitQuery.parse(request.query)
    const userId = request.userId!
    const result = await listCommissionFlows(userId, page, limit)
    return reply.send(success(result))
  })

  server.get('/finance/commission/summary', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const summary = await commissionSummary(userId)
    return reply.send(success(summary))
  })

  server.get('/finance/commission/orders', async (request, reply) => {
    await authenticate(request)
    const { page, limit, orderType, status } = z
      .object({
        // P1 修复(2026-08-06): 分页 limit 补上限
        page: z.coerce.number().int().min(1).optional().default(1),
        limit: z.coerce.number().int().min(1).max(100).optional().default(20),
        orderType: z.string().optional(),
        status: z.string().optional(),
      })
      .parse(request.query)
    const userId = request.userId!
    const conditions = [eq(orders.userId, userId)]
    if (orderType) conditions.push(eq(orders.paymentMethod, orderType))
    if (status) conditions.push(eq(orders.status, status))
    const where = conditions.length === 1 ? conditions[0] : and(...conditions)
    const rows = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset((page - 1) * limit)
    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(orders)
      .where(where)
    return reply.send(success({ items: rows, total: countRows[0]?.count ?? 0 }))
  })

  // ==========================================================================
  // 分销
  // ==========================================================================

  server.get('/finance/distribution/subordinates', async (request, reply) => {
    await authenticate(request)
    const { page, limit } = pageLimitQuery.parse(request.query)
    const userId = request.userId!
    const result = await listSubordinates(userId, page, limit)
    return reply.send(success(result))
  })

  server.get('/finance/distribution/team/center', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const center = await teamCenter(userId)
    return reply.send(success(center))
  })

  server.get('/finance/distribution/invitee-stats', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const center = await teamCenter(userId)
    return reply.send(
      success({ totalInvitees: center.totalInvitees, vipInvitees: center.vipInvitees }),
    )
  })

  // ==========================================================================
  // 提现
  // ==========================================================================

  server.post('/finance/withdrawal/apply', async (request, reply) => {
    await authenticate(request)
    const { amount: amountCents } = z.object({ amount: z.coerce.number() }).parse(request.query)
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
    if (amountCents <= 0) return reply.status(400).send(error(400, '提现金额必须为正'))

    // 风控评估：大额提现 / 异常 IP 检测
    const risk = server.riskEngine.evaluateRisk({
      userId,
      withdrawalAmountFen: amountCents,
      ip: request.ip,
    })
    if (risk.action === 'DENY') {
      request.log.warn({ userId, hits: risk.hits }, '提现被风控拒绝')
      return reply.status(403).send(error(403, '提现请求被风控拦截，请联系客服'))
    }
    if (risk.action === 'REVIEW') {
      request.log.info({ userId, hits: risk.hits }, '提现进入人工复核')
    }

    const doApply = async () => {
      const available = await availableWithdrawal(userId)
      if (amountCents > available) {
        throw Object.assign(new Error('可提现余额不足'), { statusCode: 400 })
      }
      return applyWithdrawal(
        {
          userId,
          amount: amountCents,
          method: 'wechat',
          accountInfo: {},
        },
        request.userId ?? null,
      )
    }

    // 分布式锁防并发重复提现；只有「锁不可用(acquire 失败)」才允许降级直接执行。
    // F-67:业务异常 / 释放锁失败绝不降级 —— applyWithdrawal 已提交后再跑一次 doApply()
    // 会插入第二笔提现并重复冻结(partnerTradeNo 由服务端生成，客户端无幂等键)。
    try {
      const flow = await server.distributedLock.withLock(
        `withdrawal:user:${userId}`,
        10000,
        doApply,
      )
      return reply.send(success(flow))
    } catch (e) {
      if (e instanceof LockReleaseError) {
        if (e.businessError !== undefined) {
          request.log.error(
            { err: e.cause ?? e, userId },
            '提现业务失败且分布式锁释放失败：锁残留由 TTL 兜底',
          )
          throw e.businessError
        }
        // 业务已提交、锁残留由 TTL 兜底：error 级留痕并原样上抛，不得重试/降级
        request.log.error(
          { err: e.cause ?? e, userId },
          '提现已提交但分布式锁释放失败：锁残留由 TTL 兜底，禁止重试/降级执行',
        )
        throw e
      }
      // 业务异常(含带 statusCode 的校验失败)：原样上抛，绝不降级重跑
      if (!(e instanceof LockAcquireError)) throw e
      // 锁争用(如 423)沿用原拒绝语义
      const acquireCause = e.cause as Error & { statusCode?: number }
      if (acquireCause?.statusCode) throw acquireCause
      request.log.warn({ err: acquireCause ?? e, userId }, '分布式锁不可用，降级执行提现')
      const flow = await doApply()
      return reply.send(success(flow))
    }
  })

  server.get('/finance/withdrawal/list', async (request, reply) => {
    await authenticate(request)
    const { page, limit } = pageLimitQuery.parse(request.query)
    const userId = request.userId!
    const result = await listWithdrawals(userId, page, limit)
    return reply.send(success(result))
  })

  server.get('/finance/withdrawal/summary', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const summary = await withdrawalSummary(userId)
    return reply.send(success(summary))
  })

  server.get('/finance/withdrawal/available', async (request, reply) => {
    await authenticate(request)
    const userId = request.userId!
    const available = await availableWithdrawal(userId)
    return reply.send(success({ available }))
  })

  // PUT /admin/finance/withdrawal/:id/audit — 管理员审核提现申请
  // 路径含 /admin 前缀(finance.ts 挂载于 /api),实际路径 /api/admin/finance/withdrawal/:id/audit
  // body: { status: 'approved' | 'rejected', remark?: string }
  // DB withdrawal_flows.status:0=pending 1=processing 2=completed 3=failed
  server.put('/admin/finance/withdrawal/:id/audit', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsedParams = z.object({ id: z.uuid({ error: '无效的 ID' }) }).safeParse(request.params)
    if (!parsedParams.success) {
      return reply.status(400).send(error(400, parsedParams.error.issues[0]?.message ?? '参数错误'))
    }
    const parsed = z
      .object({
        status: z.enum(['approved', 'rejected']),
        remark: z.string().max(500).optional(),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // F-62:原实现按 id 无条件 UPDATE —— (1) rejected 只改状态、不退还冻结余额,
    // token 永久卡在 frozen;(2) 已 completed(2)/已退款(3) 的流水可被改回 processing(1)
    // 再次进入打款流程(退款后又收一次钱);(3) 并发通过/驳回均成功。
    // 统一走已实现状态机:approve 只允许 0→1,reject 只允许 0→3 且同事务退还冻结。
    const operatorId = request.userId ?? null
    if (parsed.data.status === 'approved') {
      const updated = await approveWithdrawal(parsedParams.data.id, operatorId)
      if (!updated) {
        return reply.status(409).send(error(409, '提现记录不存在或已被处理'))
      }
      return reply.send(success({}))
    }
    const rejected = await rejectWithdrawal(
      parsedParams.data.id,
      parsed.data.remark ?? '管理员驳回',
      operatorId,
    )
    if (!rejected) {
      return reply.status(409).send(error(409, '提现记录不存在或已被处理'))
    }
    return reply.send(success({}))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
