// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, desc, sql, and, gte, lte, ilike, inArray } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { zhihuiValueAccounts, zhihuiValueTransactions, users, withdrawalFlows } from '@ihui/database'
import { requireAuth, requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { generateOrderNumber } from '../utils/crypto-random.js'
import { logAction } from '../services/audit-service.js'
import { validateTopupAmount } from '../services/topup-discount-service.js'
import { requireStepUpForTwoFactorUser } from '../services/two-factor-step-up-store.js'
import {
  applyWithdrawal,
  availableWithdrawal,
  commissionTotals,
  withdrawalSummary,
} from '../db/commission-queries.js'
import {
  BANK_CARD_MAX,
  BankCardStoreError,
  addStoredBankCard,
  deleteStoredBankCard,
  listStoredBankCards,
  listWalletBankCards,
  setDefaultStoredBankCard,
  toBankCardItem,
} from '../services/bank-card-store.js'
import { ensureDailyCreditRow, resolveDailyGrantPoints } from '../db/gamification-queries.js'
import { availableOf, dailyCreditStateOf } from '../services/daily-credits.js'

/**
 * 智汇值路由 — /api/zhihui-value/*（唯一账户与流水入口）
 * 数据源：zhihui_value_accounts（余额/每日赠送/预扣/冻结）+ zhihui_value_transactions（统一流水）
 */

const rechargeSchema = z.object({
  amount: z.number().int().min(1, '充值金额必须大于 0'),
  payMethod: z.string().min(1, '请选择支付方式'),
  couponId: z.string().optional(),
})

const withdrawSchema = z
  .object({
    amount: z.number().int().min(1, '提现金额必须大于 0'),
    accountType: z.string().min(1, '请选择账号类型'),
    account: z.string().trim().min(1, '请输入收款账号').optional(),
    /** 已绑定银行卡：服务端按 id 解密完整卡号，客户端无需回传。 */
    bankCardId: z.string().trim().min(1).max(64).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.bankCardId && !data.account) {
      ctx.addIssue({ code: 'custom', message: '请输入收款账号或选择已绑定银行卡' })
    }
    if (data.bankCardId && data.accountType !== 'bank') {
      ctx.addIssue({ code: 'custom', message: '使用银行卡提现时账号类型必须为 bank' })
    }
  })

const bankCardAddSchema = z.object({
  number: z.string().trim().min(12, '请输入银行卡号').max(32, '银行卡号过长'),
  holder: z.string().trim().min(1, '请输入持卡人').max(40, '持卡人过长'),
  bankName: z.string().trim().min(1, '请输入开户行').max(40, '开户行过长'),
  isDefault: z.boolean().optional(),
})

const bankCardIdSchema = z.string().trim().min(1).max(64)

const recordsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.string().optional(),
})

const zhihuiValueRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)

  // GET /bank-cards - 银行卡列表(G-962 B8;mobile-rn BankCardScreen 消费 data 数组)
  // 数据源:显式绑定卡(user_preferences group=bank_cards,值加密)+ withdrawal_flows
  // account_info 的只读投影。只回传掩码卡号;同一卡号去重;默认卡排最前。
  server.get('/bank-cards', async (request, reply) => {
    const userId = request.userId!
    const rows = await dbRead
      .select({
        method: withdrawalFlows.method,
        accountInfo: withdrawalFlows.accountInfo,
        createdAt: withdrawalFlows.createdAt,
      })
      .from(withdrawalFlows)
      .where(
        and(
          eq(withdrawalFlows.userId, userId),
          inArray(withdrawalFlows.method, ['bank', 'bank_card']),
        ),
      )
      .orderBy(desc(withdrawalFlows.createdAt))
      .limit(100)
    return reply.send(success(await listWalletBankCards(userId, rows)))
  })

  // POST /bank-cards - 新增显式绑定卡（完整卡号只落加密值，不回传）
  server.post(
    '/bank-cards',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = bankCardAddSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      try {
        const card = await addStoredBankCard(request.userId!, parsed.data)
        return reply.status(201).send(success(toBankCardItem(card)))
      } catch (err) {
        if (err instanceof BankCardStoreError) {
          const status = err.code === 'exists' ? 409 : 400
          const message =
            err.code === 'invalid-number'
              ? '银行卡号格式不正确'
              : err.code === 'exists'
                ? '该银行卡已绑定'
                : `最多绑定 ${BANK_CARD_MAX} 张银行卡`
          return reply.status(status).send(error(status, message))
        }
        throw err
      }
    },
  )

  // DELETE /bank-cards/:id - 只删显式绑定卡；历史提现投影不可删
  server.delete(
    '/bank-cards/:id',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const id = bankCardIdSchema.safeParse((request.params as { id?: string }).id)
      if (!id.success) return reply.status(400).send(error(400, '银行卡 id 不合法'))
      const deleted = await deleteStoredBankCard(request.userId!, id.data)
      if (!deleted) {
        return reply.status(404).send(error(404, '未找到可删除的绑定卡'))
      }
      return reply.send(success({ deleted: true }))
    },
  )

  // PATCH /bank-cards/:id/default - 设默认卡（历史提现投影不可设默认）
  server.patch(
    '/bank-cards/:id/default',
    { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const id = bankCardIdSchema.safeParse((request.params as { id?: string }).id)
      if (!id.success) return reply.status(400).send(error(400, '银行卡 id 不合法'))
      const ok = await setDefaultStoredBankCard(request.userId!, id.data)
      if (!ok) {
        return reply.status(404).send(error(404, '未找到可设为默认的绑定卡'))
      }
      return reply.send(success({ isDefault: true }))
    },
  )

  // GET /account — 智汇值账户总览（余额/每日赠送/预扣/冻结/累计/佣金/提现口径一次取齐）
  server.get('/account', async (request, reply) => {
    const userId = request.userId!

    // 跨日首次读取也必须先对齐今日赠送，否则同一天内 account 与 statistics/我的页会差 1 份赠送额。
    const credit = await ensureDailyCreditRow(userId)
    const grantPoints = await resolveDailyGrantPoints(userId)
    const [accountRows, totals, wd] = await Promise.all([
      db
        .select({ frozenCents: zhihuiValueAccounts.frozenCents })
        .from(zhihuiValueAccounts)
        .where(eq(zhihuiValueAccounts.userId, userId))
        .limit(1),
      commissionTotals(userId),
      withdrawalSummary(userId),
    ])
    const available = await availableWithdrawal(userId)
    const frozenCents = accountRows[0]?.frozenCents ?? 0

    return reply.send(
      success({
        balanceCents: credit.points,
        dailyCents: credit.dailyPoints,
        dailyDate: credit.dailyPointsDate,
        dailyCredit: dailyCreditStateOf(credit, new Date(), grantPoints),
        reservedCents: credit.reservedPoints ?? 0,
        frozenCents,
        availableCents: availableOf(credit),
        totalEarnedCents: credit.totalEarned,
        totalSpentCents: credit.totalSpent,
        level: credit.level,
        experience: credit.experience,
        commissionTotalCents: totals.totalCommissionCents,
        withdrawableCents: available,
        withdrawalPendingCents: wd.pendingAmount,
        withdrawnCents: wd.totalWithdrawn,
      }),
    )
  })

  // GET /balance — 兼容轻量查询（只读余额与累计口径）
  server.get('/balance', async (request, reply) => {
    const userId = request.userId!
    const credit = await ensureDailyCreditRow(userId)
    const [acc] = await db
      .select({ frozenCents: zhihuiValueAccounts.frozenCents })
      .from(zhihuiValueAccounts)
      .where(eq(zhihuiValueAccounts.userId, userId))
      .limit(1)
    const [rechargeSum] = await db
      .select({ total: sql<number>`coalesce(sum(abs(${zhihuiValueTransactions.amountCents})), 0)::bigint` })
      .from(zhihuiValueTransactions)
      .where(
        and(
          eq(zhihuiValueTransactions.userId, userId),
          eq(zhihuiValueTransactions.source, 'recharge'),
        ),
      )
    const [withdrawSum] = await db
      .select({ total: sql<number>`coalesce(sum(abs(${zhihuiValueTransactions.amountCents})), 0)::bigint` })
      .from(zhihuiValueTransactions)
      .where(
        and(
          eq(zhihuiValueTransactions.userId, userId),
          eq(zhihuiValueTransactions.source, 'withdraw'),
        ),
      )
    return reply.send(
      success({
        balanceCents: credit.points,
        frozenCents: acc?.frozenCents ?? 0,
        totalRechargeCents: toCount(rechargeSum?.total),
        totalWithdrawCents: toCount(withdrawSum?.total),
      }),
    )
  })

  // POST /recharge - P0-1 修复:不直接加余额,只创建订单号返回
  // 余额增加只能通过 payment-gateway.ts 支付回调调 rechargeToken(带幂等保护)
  server.post(
    '/recharge',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = rechargeSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // P0-21 集成:校验最低充值额(按支付方式,阶梯折扣配置)
      const validation = await validateTopupAmount(parsed.data.amount, parsed.data.payMethod)
      if (!validation.valid) {
        return reply.status(400).send(error(400, validation.reason ?? '充值金额校验失败'))
      }
      const orderNo = generateOrderNumber('RC')
      // 不 update zhihuiValueAccounts,不 insert zhihuiValueTransactions!余额增加只能走支付回调
      return reply.status(201).send(success({ orderNo, payUrl: undefined }))
    },
  )

  // POST /withdraw - P0 死锁修复(2026-08-02 Bug A4):原实现只 frozen += amount,
  // 不扣 token,不写 withdrawalFlows,资金永久冻结(用户无法提现也无法消费)。
  // 改为代理调用 applyWithdrawal,它在事务内原子执行:
  //   token -= actualAmount, frozen += actualAmount, INSERT withdrawalFlows
  // 这样资金链路完整,后续审批/驳回/回调能正确流转。
  server.post(
    '/withdraw',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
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
      const parsed = withdrawSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { amount, account, accountType, bankCardId } = parsed.data
      try {
        let payoutAccount = account
        let payoutAccountType = accountType
        if (bankCardId) {
          const cards = await listStoredBankCards(userId)
          const card = cards.find((item) => item.id === bankCardId)
          if (!card) {
            return reply.status(400).send(error(400, '未找到该银行卡，请重新选择'))
          }
          // 完整卡号只在服务端内存中使用；落库仍走 applyWithdrawal 的 accountInfo 加密链路。
          payoutAccount = card.number
          payoutAccountType = 'bank'
        }
        if (!payoutAccount) {
          return reply.status(400).send(error(400, '请输入收款账号或选择已绑定银行卡'))
        }
        const flow = await applyWithdrawal(
          {
            userId,
            amount,
            method: payoutAccountType,
            accountInfo: {
              accountType: payoutAccountType,
              account: payoutAccount,
              ...(bankCardId ? { bankCardId } : {}),
            },
            // F-63:与 /finance/withdrawal 同口径,仅佣金可提现
            requireCommissionEligibility: true,
          },
          userId,
        )
        return reply.status(201).send(success(flow))
      } catch (e) {
        const err = e as Error & { statusCode?: number }
        const statusCode = err.statusCode ?? 500
        // 异常原文只进服务端日志;5xx/未知异常对外统一兜底,DB/内部异常文本不出仓。
        // 4xx 只可能来自本服务显式抛出的业务错误(如 applyWithdrawal 的"可提现余额不足"),
        // 保留业务文案,与 finance.ts / user/withdrawal-routes.ts 等既有提现入口口径一致。
        request.log.error({ err: e }, 'wallet operation failed')
        const message =
          statusCode < 500 ? err.message || '操作失败,请稍后重试' : '服务暂时不可用,请稍后重试'
        return reply.status(statusCode).send(error(statusCode, message))
      }
    },
  )

  // GET /transactions — 统一智汇值流水（分页 + 类型/来源/时间/关键字筛选）
  server.get('/transactions', async (request, reply) => {
    const userId = request.userId!
    const parsed = transactionsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, type, source, keyword, startDate, endDate } = parsed.data
    const offset = (page - 1) * pageSize
    const conds = [eq(zhihuiValueTransactions.userId, userId)]
    if (type) conds.push(eq(zhihuiValueTransactions.type, type))
    if (source) conds.push(eq(zhihuiValueTransactions.source, source))
    if (keyword) conds.push(ilike(zhihuiValueTransactions.description, `%${keyword}%`))
    if (startDate) conds.push(gte(zhihuiValueTransactions.createdAt, startDate))
    if (endDate) conds.push(lte(zhihuiValueTransactions.createdAt, endDate))
    const where = and(...conds)

    const [list, countRows] = await Promise.all([
      dbRead
        .select()
        .from(zhihuiValueTransactions)
        .where(where)
        .orderBy(desc(zhihuiValueTransactions.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::bigint` })
        .from(zhihuiValueTransactions)
        .where(where),
    ])

    return reply.send(
      success({
        list: list.map((f) => ({
          id: f.id,
          type: f.type,
          source: f.source,
          amountCents: f.amountCents,
          balanceAfterCents: f.balanceAfterCents,
          description: f.description,
          referenceId: f.referenceId,
          relatedOrderNo: f.relatedOrderNo,
          createdAt: f.createdAt.toISOString(),
        })),
        total: toCount(countRows[0]?.count),
        page,
        pageSize,
      }),
    )
  })

  // GET /withdraw/records — 提现记录（以 withdrawal_flows 为准，展示真实审核状态）
  server.get('/withdraw/records', async (request, reply) => {
    const userId = request.userId!
    const parsed = recordsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const offset = (page - 1) * pageSize
    const where = eq(withdrawalFlows.userId, userId)
    const [list, countRows] = await Promise.all([
      dbRead
        .select()
        .from(withdrawalFlows)
        .where(where)
        .orderBy(desc(withdrawalFlows.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::bigint` })
        .from(withdrawalFlows)
        .where(where),
    ])
    const statusText = (v: number): string =>
      v === 0 ? 'pending' : v === 1 ? 'approved' : v === 2 ? 'completed' : v === 3 ? 'rejected' : 'failed'
    return reply.send(
      success({
        list: list.map((f) => ({
          id: f.id,
          amount: f.originalAmount,
          actualAmount: f.amount,
          fee: f.fee,
          type: 'withdraw' as const,
          status: statusText(f.status),
          payMethod: f.method,
          remark: f.rejectReason ?? f.failureReason ?? null,
          createdAt: f.createdAt.toISOString(),
        })),
        total: toCount(countRows[0]?.count),
        page,
        pageSize,
      }),
    )
  })

  // GET /recharge/records — 充值记录
  server.get('/recharge/records', async (request, reply) => {
    const userId = request.userId!
    const parsed = recordsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const offset = (page - 1) * pageSize
    const where = and(
      eq(zhihuiValueTransactions.userId, userId),
      eq(zhihuiValueTransactions.source, 'recharge'),
    )
    const [list, countRows] = await Promise.all([
      dbRead
        .select()
        .from(zhihuiValueTransactions)
        .where(where)
        .orderBy(desc(zhihuiValueTransactions.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::bigint` })
        .from(zhihuiValueTransactions)
        .where(where),
    ])
    return reply.send(
      success({
        list: list.map((f) => ({
          id: f.id,
          amountCents: f.amountCents,
          balanceAfterCents: f.balanceAfterCents,
          type: 'recharge' as const,
          status: 'success',
          payMethod: null,
          description: f.description,
          relatedOrderNo: f.relatedOrderNo,
          createdAt: f.createdAt.toISOString(),
        })),
        total: toCount(countRows[0]?.count),
        page,
        pageSize,
      }),
    )
  })
}

const transactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: z.string().max(16).optional(),
  source: z.string().max(32).optional(),
  keyword: z.string().max(100).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
})

/**
 * 管理员智汇值路由 — 主 agent 注册前缀 /api/admin/zhihui-value/*
 * 端点:GET /stats(统计聚合)/ GET /flows(全量流水审计)/ POST /adjust(管理员调整)
 */
const adminFlowsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  userId: z.uuid().optional(),
  type: z.string().max(16).optional(),
  source: z.string().max(32).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  keyword: z.string().max(100).optional(),
})

const adjustSchema = z.object({
  userId: z.uuid({ error: '用户 ID 格式错误' }),
  amountCents: z
    .number()
    .int()
    .refine((v) => v !== 0, '调整金额不能为 0'),
  remark: z.string().max(500).optional(),
})

function startOfDay(d: Date): Date {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

/**
 * 将 bigint 聚合结果归一化为 number。
 * PG int8 经驱动常以字符串返回,这里统一转 number;空值/非法值兜底 0,保持接口 number 契约。
 */
export function toCount(value: unknown): number {
  if (value === null || value === undefined) return 0
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : 0
}

export const adminZhihuiValueRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // GET /stats — 智汇值统计聚合(全部 dbRead + Promise.all 并发)
  server.get('/stats', async (_request, reply) => {
    const todayStart = startOfDay(new Date())
    const sevenDaysAgo = startOfDay(new Date(Date.now() - 6 * 24 * 60 * 60 * 1000))
    const tx = zhihuiValueTransactions
    const [rechargeSum, withdrawSum, commissionSum, adjustSum, todayRecharge, todayWithdraw, daily, activeWallets] =
      await Promise.all([
        dbRead.select({ total: sql<number>`coalesce(sum(abs(${tx.amountCents})), 0)::bigint` }).from(tx).where(eq(tx.source, 'recharge')),
        dbRead.select({ total: sql<number>`coalesce(sum(abs(${tx.amountCents})), 0)::bigint` }).from(tx).where(eq(tx.source, 'withdraw')),
        dbRead.select({ total: sql<number>`coalesce(sum(${tx.amountCents}), 0)::bigint` }).from(tx).where(eq(tx.source, 'commission')),
        dbRead.select({ total: sql<number>`coalesce(sum(${tx.amountCents}), 0)::bigint` }).from(tx).where(eq(tx.source, 'admin_adjust')),
        dbRead
          .select({ count: sql<number>`count(*)::bigint`, amount: sql<number>`coalesce(sum(abs(${tx.amountCents})), 0)::bigint` })
          .from(tx)
          .where(and(eq(tx.source, 'recharge'), gte(tx.createdAt, todayStart))),
        dbRead
          .select({ count: sql<number>`count(*)::bigint`, amount: sql<number>`coalesce(sum(abs(${tx.amountCents})), 0)::bigint` })
          .from(tx)
          .where(and(eq(tx.source, 'withdraw'), gte(tx.createdAt, todayStart))),
        dbRead
          .select({
            date: sql<string>`to_char(date_trunc('day', ${tx.createdAt}), 'YYYY-MM-DD')`,
            recharge: sql<number>`coalesce(sum(abs(${tx.amountCents})) filter (where ${tx.source} = 'recharge'), 0)::bigint`,
            withdraw: sql<number>`coalesce(sum(abs(${tx.amountCents})) filter (where ${tx.source} = 'withdraw'), 0)::bigint`,
            commission: sql<number>`coalesce(sum(${tx.amountCents}) filter (where ${tx.source} = 'commission'), 0)::bigint`,
          })
          .from(tx)
          .where(gte(tx.createdAt, sevenDaysAgo))
          .groupBy(sql`date_trunc('day', ${tx.createdAt})`)
          .orderBy(sql`date_trunc('day', ${tx.createdAt})`),
        dbRead
          .select({ count: sql<number>`count(*)::bigint` })
          .from(zhihuiValueAccounts)
          .where(sql`${zhihuiValueAccounts.balanceCents} > 0`),
      ])

    return reply.send(
      success({
        totalRechargeCents: toCount(rechargeSum[0]?.total),
        totalWithdrawCents: toCount(withdrawSum[0]?.total),
        totalCommissionCents: toCount(commissionSum[0]?.total),
        totalAdminAdjustCents: toCount(adjustSum[0]?.total),
        todayRecharge: { count: toCount(todayRecharge[0]?.count), amountCents: toCount(todayRecharge[0]?.amount) },
        todayWithdraw: { count: toCount(todayWithdraw[0]?.count), amountCents: toCount(todayWithdraw[0]?.amount) },
        daily: daily.map((d) => ({
          date: d.date,
          rechargeCents: toCount(d.recharge),
          withdrawCents: toCount(d.withdraw),
          commissionCents: toCount(d.commission),
        })),
        activeWallets: toCount(activeWallets[0]?.count),
      }),
    )
  })

  // GET /flows — 全量智汇值流水审计(管理员视角,所有用户)+ 分页筛选 + JOIN users
  server.get('/flows', async (request, reply) => {
    const parsed = adminFlowsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, userId, type, source, startDate, endDate, keyword } = parsed.data
    const offset = (page - 1) * pageSize
    const conds = []
    if (userId) conds.push(eq(zhihuiValueTransactions.userId, userId))
    if (type) conds.push(eq(zhihuiValueTransactions.type, type))
    if (source) conds.push(eq(zhihuiValueTransactions.source, source))
    if (startDate) conds.push(gte(zhihuiValueTransactions.createdAt, startDate))
    if (endDate) conds.push(lte(zhihuiValueTransactions.createdAt, endDate))
    if (keyword) conds.push(ilike(zhihuiValueTransactions.description, `%${keyword}%`))
    const where = and(...conds)

    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          id: zhihuiValueTransactions.id,
          userId: zhihuiValueTransactions.userId,
          type: zhihuiValueTransactions.type,
          source: zhihuiValueTransactions.source,
          amountCents: zhihuiValueTransactions.amountCents,
          balanceAfterCents: zhihuiValueTransactions.balanceAfterCents,
          description: zhihuiValueTransactions.description,
          referenceId: zhihuiValueTransactions.referenceId,
          operatorId: zhihuiValueTransactions.operatorId,
          relatedOrderNo: zhihuiValueTransactions.relatedOrderNo,
          createdAt: zhihuiValueTransactions.createdAt,
          nickname: users.nickname,
          avatar: users.avatar,
        })
        .from(zhihuiValueTransactions)
        .innerJoin(users, eq(zhihuiValueTransactions.userId, users.id))
        .where(where)
        .orderBy(desc(zhihuiValueTransactions.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead.select({ count: sql<number>`count(*)::bigint` }).from(zhihuiValueTransactions).where(where),
    ])

    return reply.send(
      success({
        list: list.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() })),
        total: toCount(totalRows[0]?.count),
        page,
        pageSize,
      }),
    )
  })

  // POST /adjust — 管理员调整智汇值余额(事务:查余额 → 更新 → 记流水 → 审计)
  server.post(
    '/adjust',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = adjustSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { userId, amountCents, remark } = parsed.data
      const operatorId = request.userId!
      try {
        const result = await db.transaction(async (tx) => {
          await tx.insert(zhihuiValueAccounts).values({ userId }).onConflictDoNothing({ target: zhihuiValueAccounts.userId })
          const [updated] = await tx
            .update(zhihuiValueAccounts)
            .set({
              balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${amountCents}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(zhihuiValueAccounts.userId, userId),
                amountCents >= 0
                  ? undefined
                  : sql`${zhihuiValueAccounts.balanceCents} + ${amountCents} >= 0`,
              ),
            )
            .returning()
          if (!updated) throw Object.assign(new Error('调整后余额不能为负数'), { statusCode: 400 })
          const [flow] = await tx
            .insert(zhihuiValueTransactions)
            .values({
              userId,
              type: 'adjust',
              source: 'admin_adjust',
              amountCents,
              balanceAfterCents: updated.balanceCents,
              description: remark ?? `管理员调整 ${amountCents > 0 ? '+' : ''}${amountCents}`,
              operatorId,
            })
            .returning()
          if (!flow) throw new Error('余额调整成功但流水记录创建失败')
          return { account: updated, flow }
        })
        await logAction({
          userId: operatorId,
          action: 'zhihui_value.admin_adjust',
          resourceType: 'zhihui_value',
          resourceId: userId,
          details: { targetUserId: userId, amountCents, remark, balanceAfterCents: result.flow.balanceAfterCents },
        })
        return reply.status(201).send(success(result))
      } catch (e) {
        const err = e as Error & { statusCode?: number }
        const statusCode = err.statusCode ?? 500
        request.log.error({ err: e }, 'zhihui value adjust failed')
        const message = statusCode < 500 ? err.message || '操作失败,请稍后重试' : '服务暂时不可用,请稍后重试'
        return reply.status(statusCode).send(error(statusCode, message))
      }
    },
  )
}

export default zhihuiValueRoutes

