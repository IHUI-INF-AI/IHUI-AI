// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAdmin, requireAuth } from '../plugins/require-permission.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import { logAction } from '../services/audit-service.js'
import { notifyUser } from '../services/business-notify.js'
import { success, error } from '../utils/response.js'
import { recommendFiatPayMethod } from '@ihui/shared/utils/fiat-recharge-channel'
import { listFiatRechargeChannels } from '../services/payment-channels.js'
import {
  FiatAccountError,
  adminAdjustFiatAccount,
  createFiatUsdtRecharge,
  createFiatWithdrawal,
  exchangeFiatToZhihui,
  getAdminFiatOverview,
  getFiatAccountSummary,
  listAdminFiatAccounts,
  listAdminFiatRechargeOrders,
  listAdminFiatTransactions,
  listAdminFiatWithdrawals,
  listFiatRechargeOrders,
  listFiatTransactions,
  listFiatTransactionsForExport,
  listFiatWithdrawals,
  reviewFiatWithdrawal,
} from '../services/fiat-account-service.js'

const exchangeSchema = z.object({
  amountCents: z.number().int().min(100, '兑换金额至少 1 元'),
})

const usdtRechargeSchema = z.object({
  amountCents: z.number().int().min(100, '充值金额至少 1 元'),
  network: z.enum(
    [
      'TRC20',
      'ERC20',
      'ERC20_USDC',
      'POLYGON_USDC',
      'XLAYER_USDT',
      'XLAYER_USDC',
      'BSC_USDT',
      'BSC_USDC',
      'BASE_USDC',
      'ARBITRUM_USDC',
      'OPTIMISM_USDC',
      'AVALANCHE_USDC',
    ],
    {
      message:
        '链上网络仅支持 TRC20、ERC20、ERC20_USDC、POLYGON_USDC、XLAYER_USDT、XLAYER_USDC、BSC_USDT、BSC_USDC、BASE_USDC、ARBITRUM_USDC、OPTIMISM_USDC 或 AVALANCHE_USDC',
    },
  ),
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

const txFilterSchema = pageQuerySchema.extend({
  type: z.string().trim().max(32).optional(),
  source: z.string().trim().max(32).optional(),
  keyword: z.string().trim().max(100).optional(),
  startDate: z.string().trim().optional(),
  endDate: z.string().trim().optional(),
})

function parseDateParam(value: string | undefined, endOfDay = false): Date | undefined {
  if (!value) return undefined
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value)
  const d = new Date(dateOnly ? `${value}T${endOfDay ? '23:59:59.999' : '00:00:00.000'}+08:00` : value)
  return Number.isNaN(d.getTime()) ? undefined : d
}

function txFiltersOf(data: z.infer<typeof txFilterSchema>) {
  return {
    type: data.type || undefined,
    source: data.source || undefined,
    keyword: data.keyword || undefined,
    startDate: parseDateParam(data.startDate, false),
    endDate: parseDateParam(data.endDate, true),
  }
}

const adminListSchema = pageQuerySchema.extend({
  status: z.string().optional(),
  userId: z.string().trim().max(64).optional(),
  keyword: z.string().trim().max(100).optional(),
})

const adminTxSchema = pageQuerySchema.extend({
  type: z.string().trim().max(32).optional(),
  source: z.string().trim().max(32).optional(),
  userId: z.string().trim().max(64).optional(),
  keyword: z.string().trim().max(100).optional(),
})

const adminRechargeSchema = pageQuerySchema.extend({
  status: z.string().optional(),
  userId: z.string().trim().max(64).optional(),
  keyword: z.string().trim().max(100).optional(),
})

const adminAccountsSchema = pageQuerySchema.extend({
  keyword: z.string().trim().max(100).optional(),
})

const adjustSchema = z.object({
  userId: z.string().trim().min(1, '请填写用户编号').max(64),
  bucket: z.enum(['principal', 'profit', 'gift'], { message: '分桶只能是本金、收益或赠金' }),
  amountCents: z
    .number()
    .int('调整金额必须是整数分')
    .refine((v) => v !== 0, '调整金额不能为 0'),
  reason: z.string().trim().min(2, '请填写至少 2 个字的调整原因').max(255),
})

const rejectSchema = z.object({
  reason: z.string().trim().min(1, '请填写驳回原因').max(255),
})

const completeSchema = z.object({
  receiptNo: z.string().trim().min(1, '请填写打款或退款回单号').max(128),
  receiptVoucherUrl: z.string().trim().max(512).optional(),
})

function fail(request: FastifyRequest, reply: FastifyReply, e: unknown, label: string) {
  if (e instanceof FiatAccountError) {
    return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
  }
  request.log.error({ err: e }, label)
  return reply.status(500).send(error(500, '服务暂时不可用，请稍后重试'))
}

async function safeNotify(
  server: Parameters<typeof notifyUser>[0],
  input: Parameters<typeof notifyUser>[1],
) {
  try {
    await notifyUser(server, input)
  } catch {
    // 站内通知失败不影响资金主流程，保留主流程结果
  }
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

  // 智能推荐充值渠道（AI 支付管家可调用）：只回推荐结果 + 可用渠道摘要，不下单不碰资金
  server.get('/recharge-recommendation', async (request, reply) => {
    try {
      const channels = await listFiatRechargeChannels()
      return reply.send(
        success({
          recommendation: recommendFiatPayMethod(channels),
          channels: channels.map((c) => ({
            code: c.code,
            name: c.name,
            kind: c.kind,
            available: c.available,
          })),
        }),
      )
    } catch (e) {
      return fail(request, reply, e, 'fiat account recharge recommendation failed')
    }
  })

  server.get('/transactions', async (request, reply) => {
    const parsed = txFilterSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const { page, pageSize } = parsed.data
      return reply.send(
        success(
          await listFiatTransactions(
            request.userId!,
            page,
            pageSize,
            txFiltersOf(parsed.data),
          ),
        ),
      )
    } catch (e) {
      return fail(request, reply, e, 'fiat account transactions failed')
    }
  })

  server.get('/transactions/export', async (request, reply) => {
    const parsed = txFilterSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const rows = await listFiatTransactionsForExport(request.userId!, txFiltersOf(parsed.data))
      return reply.send(success({ list: rows }))
    } catch (e) {
      return fail(request, reply, e, 'fiat account transactions export failed')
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
        await safeNotify(server, {
          userId: request.userId!,
          type: 'order',
          title: '真钱兑换智汇值成功',
          content: `${(result.amountCents / 100).toFixed(2)} 元已兑换为等额智汇值`,
          data: { page: '/assets?tab=zhihui-value', exchangeNo: result.exchangeNo },
          idempotencyKey: `fiat-exchange:${result.exchangeNo}`,
        })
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
        await safeNotify(server, {
          userId,
          type: 'order',
          title: '提现申请已提交',
          content: `提现 ${(row.amountCents / 100).toFixed(2)} 元已提交审核，审核期间金额已冻结`,
          data: { page: '/assets?tab=fiat', withdrawalNo: row.withdrawalNo },
          idempotencyKey: `fiat-withdrawal-apply:${row.withdrawalNo}`,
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

  server.get('/overview', async (request, reply) => {
    try {
      return reply.send(success(await getAdminFiatOverview()))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat overview failed')
    }
  })

  server.get('/accounts', async (request, reply) => {
    const parsed = adminAccountsSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await listAdminFiatAccounts(parsed.data)))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat accounts failed')
    }
  })

  server.get('/transactions', async (request, reply) => {
    const parsed = adminTxSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await listAdminFiatTransactions(parsed.data)))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat transactions failed')
    }
  })

  server.get('/recharge-orders', async (request, reply) => {
    const parsed = adminRechargeSchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      return reply.send(success(await listAdminFiatRechargeOrders(parsed.data)))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat recharge orders failed')
    }
  })

  server.post(
    '/adjust',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = adjustSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const result = await adminAdjustFiatAccount({
          ...parsed.data,
          operatorId: request.userId!,
        })
        await logAction({
          userId: request.userId!,
          action: 'fiat_account.admin_adjust',
          resourceType: 'fiat_account',
          resourceId: parsed.data.userId,
          details: {
            bucket: parsed.data.bucket,
            amountCents: parsed.data.amountCents,
            reason: parsed.data.reason,
            transactionId: result.transactionId,
          },
        })
        await safeNotify(server, {
          userId: parsed.data.userId,
          type: 'order',
          title: '真钱账户余额已调整',
          content: `管理员已调整您的${parsed.data.bucket === 'principal' ? '本金' : parsed.data.bucket === 'profit' ? '收益' : '赠金'} ${parsed.data.amountCents > 0 ? '+' : ''}${(parsed.data.amountCents / 100).toFixed(2)} 元`,
          data: { page: '/assets?tab=fiat' },
          idempotencyKey: `fiat-adjust:${result.transactionId}`,
        })
        return reply.send(success({ account: result.account, transactionId: result.transactionId }))
      } catch (e) {
        return fail(request, reply, e, 'admin fiat adjust failed')
      }
    },
  )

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
      await safeNotify(server, {
        userId: row.userId,
        type: 'order',
        title: '提现申请审核通过',
        content: `提现 ${(row.amountCents / 100).toFixed(2)} 元已审核通过，等待打款`,
        data: { page: '/assets?tab=fiat', withdrawalNo: row.withdrawalNo },
        idempotencyKey: `fiat-withdrawal-approve:${row.withdrawalNo}`,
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
      await safeNotify(server, {
        userId: row.userId,
        type: 'order',
        title: '提现申请未通过',
        content: `提现 ${(row.amountCents / 100).toFixed(2)} 元已驳回并退回可用余额：${body.data.reason}`,
        data: { page: '/assets?tab=fiat', withdrawalNo: row.withdrawalNo },
        idempotencyKey: `fiat-withdrawal-reject:${row.withdrawalNo}`,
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
        receiptVoucherUrl: body.data.receiptVoucherUrl,
      })
      await logAction({
        userId: request.userId!,
        action: 'fiat_account.withdrawal_complete',
        resourceType: 'fiat_withdrawal',
        resourceId: row.id,
        details: {
          withdrawalNo: row.withdrawalNo,
          receiptNo: body.data.receiptNo,
          receiptVoucherUrl: body.data.receiptVoucherUrl ?? null,
        },
      })
      await safeNotify(server, {
        userId: row.userId,
        type: 'order',
        title: '提现已完成',
        content: `提现 ${(row.amountCents / 100).toFixed(2)} 元已打款/退回完成，回单号 ${row.receiptNo ?? ''}`,
        data: { page: '/assets?tab=fiat', withdrawalNo: row.withdrawalNo },
        idempotencyKey: `fiat-withdrawal-complete:${row.withdrawalNo}`,
      })
      return reply.send(success(row))
    } catch (e) {
      return fail(request, reply, e, 'admin fiat withdrawal complete failed')
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
