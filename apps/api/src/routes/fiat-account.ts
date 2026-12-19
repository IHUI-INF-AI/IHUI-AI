import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAdmin, requireAuth } from '../plugins/require-permission.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import { logAction } from '../services/audit-service.js'
import { success, error } from '../utils/response.js'
import {
  FiatAccountError,
  createFiatUsdtRecharge,
  createFiatWithdrawal,
  exchangeFiatToZhihui,
  getFiatAccountSummary,
  listAdminFiatWithdrawals,
  listFiatRechargeOrders,
  listFiatTransactions,
  listFiatWithdrawals,
  reviewFiatWithdrawal,
} from '../services/fiat-account-service.js'

const exchangeSchema = z.object({
  amountCents: z.number().int().min(100, '兑换金额至少 1 元'),
})

const usdtRechargeSchema = z.object({
  amountCents: z.number().int().min(100, '充值金额至少 1 元'),
  network: z.enum(['TRC20', 'ERC20'], { message: 'USDT 网络仅支持 TRC20 或 ERC20' }),
})

const withdrawCreateSchema = z
  .object({
    amountCents: z.number().int().min(100, '提现金额至少 1 元'),
    source: z.enum(['principal', 'profit']),
    channel: z.enum(['original', 'bank_card']).optional(),
    rechargeOrderNo: z.string().trim().min(1).max(64).optional(),
    bankCardId: z.string().trim().min(1).max(64).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.source === 'principal' && !data.rechargeOrderNo) {
      ctx.addIssue({ code: 'custom', message: '本金原路退回必须选择一笔充值订单' })
    }
    if (data.source === 'profit' && !data.bankCardId) {
      ctx.addIssue({ code: 'custom', message: '收益提现请选择一张已绑定的银行卡' })
    }
  })

const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const adminListSchema = pageQuerySchema.extend({
  status: z.string().optional(),
})

const rejectSchema = z.object({
  reason: z.string().trim().min(1, '请填写驳回原因').max(255),
})

const completeSchema = z.object({
  receiptNo: z.string().trim().min(1, '请填写打款或退款回单号').max(128),
})

function fail(
  request: FastifyRequest,
  reply: FastifyReply,
  e: unknown,
  label: string,
) {
  if (e instanceof FiatAccountError) {
    return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
  }
  request.log.error({ err: e }, label)
  return reply.status(500).send(error(500, '服务暂时不可用，请稍后重试'))
}

export const fiatAccountRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)

  server.get('/summary', async (request, reply) => {
    try {
      return reply.send(success(await getFiatAccountSummary(request.userId!)))
    } catch (e) {
      return fail(request, reply, e, 'fiat account summary failed')
    }
  })

  server.get('/transactions', async (request, reply) => {
    const parsed = pageQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(
        success(await listFiatTransactions(request.userId!, parsed.data.page, parsed.data.pageSize)),
      )
    } catch (e) {
      return fail(request, reply, e, 'fiat account transactions failed')
    }
  })

  server.get('/recharge-orders', async (request, reply) => {
    try {
      return reply.send(success(await listFiatRechargeOrders(request.userId!)))
    } catch (e) {
      return fail(request, reply, e, 'fiat recharge orders failed')
    }
  })

  server.post(
    '/usdt/create',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = usdtRechargeSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const result = await createFiatUsdtRecharge(
          request.userId!,
          parsed.data.amountCents,
          parsed.data.network,
        )
        return reply.status(201).send(success(result))
      } catch (e) {
        const status =
          e && typeof e === 'object' && 'statusCode' in e
            ? Number((e as { statusCode?: unknown }).statusCode)
            : 0
        if (status >= 400 && status < 500 && e instanceof Error) {
          return reply.status(status).send(error(status, e.message))
        }
        return fail(request, reply, e, 'fiat usdt recharge create failed')
      }
    },
  )

  server.post(
    '/exchange',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = exchangeSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const result = await exchangeFiatToZhihui(request.userId!, parsed.data.amountCents)
        return reply.status(201).send(success(result))
      } catch (e) {
        return fail(request, reply, e, 'fiat exchange failed')
      }
    },
  )

  server.get('/withdrawals', async (request, reply) => {
    try {
      return reply.send(success(await listFiatWithdrawals(request.userId!)))
    } catch (e) {
      return fail(request, reply, e, 'fiat withdrawals list failed')
    }
  })

  server.post(
    '/withdrawals',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const userId = request.userId!
      const stepUp = await requireStepUpForTwoFactorUser({
        userId,
        redis: request.server.redis,
      })
      if (!stepUp.ok) {
        return reply
          .status(401)
          .send(
            error(
              401,
              stepUp.code === 'STEP_UP_REQUIRED'
                ? '该操作需要二次验证：请先完成两步验证后再提交提现申请'
                : '暂时无法确认该账号的两步验证状态，请稍后重试',
              stepUp.code,
            ),
          )
      }
      const parsed = withdrawCreateSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const row = await createFiatWithdrawal({
          userId,
          amountCents: parsed.data.amountCents,
          source: parsed.data.source,
          channel: parsed.data.channel,
          rechargeOrderNo: parsed.data.rechargeOrderNo,
          bankCardId: parsed.data.bankCardId,
        })
        return reply.status(201).send(success(row))
      } catch (e) {
        return fail(request, reply, e, 'fiat withdrawal create failed')
      }
    },
  )
}

export const adminFiatAccountRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/withdrawals', async (request, reply) => {
    const parsed = adminListSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await listAdminFiatWithdrawals(parsed.data)))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat withdrawals list failed')
    }
  })

  server.post('/withdrawals/:id/approve', async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).safeParse(request.params)
    if (!params.success) return reply.status(400).send(error(400, '提现申请编号格式不正确'))
    try {
      const row = await reviewFiatWithdrawal({
        id: params.data.id,
        action: 'approve',
        operatorId: request.userId!,
      })
      await logAction({
        userId: request.userId!,
        action: 'fiat_account.withdrawal_approve',
        resourceType: 'fiat_withdrawal',
        resourceId: row.id,
        details: { withdrawalNo: row.withdrawalNo, amountCents: row.amountCents },
      })
      return reply.send(success(row))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat withdrawal approve failed')
    }
  })

  server.post('/withdrawals/:id/reject', async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).safeParse(request.params)
    const body = rejectSchema.safeParse(request.body)
    if (!params.success) return reply.status(400).send(error(400, '提现申请编号格式不正确'))
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const row = await reviewFiatWithdrawal({
        id: params.data.id,
        action: 'reject',
        operatorId: request.userId!,
        rejectReason: body.data.reason,
      })
      await logAction({
        userId: request.userId!,
        action: 'fiat_account.withdrawal_reject',
        resourceType: 'fiat_withdrawal',
        resourceId: row.id,
        details: { withdrawalNo: row.withdrawalNo, reason: body.data.reason },
      })
      return reply.send(success(row))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat withdrawal reject failed')
    }
  })

  server.post('/withdrawals/:id/complete', async (request, reply) => {
    const params = z.object({ id: z.string().uuid() }).safeParse(request.params)
    const body = completeSchema.safeParse(request.body)
    if (!params.success) return reply.status(400).send(error(400, '提现申请编号格式不正确'))
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const row = await reviewFiatWithdrawal({
        id: params.data.id,
        action: 'complete',
        operatorId: request.userId!,
        receiptNo: body.data.receiptNo,
      })
      await logAction({
        userId: request.userId!,
        action: 'fiat_account.withdrawal_complete',
        resourceType: 'fiat_withdrawal',
        resourceId: row.id,
        details: { withdrawalNo: row.withdrawalNo, receiptNo: body.data.receiptNo },
      })
      return reply.send(success(row))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat withdrawal complete failed')
    }
  })
}
