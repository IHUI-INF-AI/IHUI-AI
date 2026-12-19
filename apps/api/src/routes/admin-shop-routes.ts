// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 管理后台商城/API 分组路由（5 个端点）。
 * 替代 admin-missing-routes.ts 中的 registerEmptyStub 空桩。
 * 复用现有 zhihuiValueAccounts/zhihuiValueTransactions/zhsProduct/withdrawalFlows/developerApiKeys 表。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { randomUUID } from 'node:crypto'
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { eq, or, ilike, desc, sql, and, inArray, ne, type SQL, isNull } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { db } from '../db/index.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { toSafeCount } from '../utils/safe-count.js'
import { isUuidString } from '../utils/uuid.js'
import { ZHIHUI_VALUE_SOURCE } from '../services/relay-billing-service.js'
import { failWithdrawal, recordWithdrawalPaymentConflict } from '../db/commission-queries.js'
import { isUniqueViolationOn } from '../utils/db-errors.js'
import { MEDIA_BASE64_BODY_LIMIT } from '../config/body-limits.js'
import { isAppError } from '../errors/AppError.js'
import { extractWithdrawalReturnReceipt } from '../services/withdrawal-receipt-ai.js'
// DB-35:email/phone 列存密文;提现列表的 user 筛选降级为 lookup 精确匹配
import { contactLookupForSearch } from '../utils/user-contact.js'
import {
  zhihuiValueAccounts,
  zhihuiValueTransactions,
  zhsProduct,
  withdrawalFlows,
  withdrawalPaymentConflicts,
  developerApiKeys,
  users,
  type ZhsProduct,
  type WithdrawalFlow,
} from '@ihui/database'

/** 审核/失败操作人展示：与申请人 users join 分开别名，避免同表两次 join 冲突。 */
const operatorUsers = alias(users, 'operator_users')

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.transform(emptyToUndefined).pipe(z.string().max(200).optional()),
})

const idParamSchema = z.object({ id: z.string() })

const productStatusSchema = z.enum(['online', 'offline'])
type ProductStatus = z.infer<typeof productStatusSchema>
const PRODUCT_INT: Record<ProductStatus, number> = { online: 1, offline: 0 }
const isProductStatus = (s: string): s is ProductStatus => s === 'online' || s === 'offline'
const productStatusFromInt = (s: number | null): ProductStatus => (s === 1 ? 'online' : 'offline')

const withdrawalStatusSchema = z.enum(['pending', 'approved', 'rejected', 'completed', 'failed'])
type WithdrawalStatus = z.infer<typeof withdrawalStatusSchema>
// F-457:withdrawal_flows.status 全仓唯一口径(schema 注释):0=pending 1=processing 2=completed
// 3=failed(驳回/终态失败)。此前这里把 rejected 写 4,与主链路驳回(rejectWithdrawal 写 3)分裂
// ⇒ 主链路驳回单在商城后台显示 failed、按 rejected 筛选查不到、资金统计四类计数之和 < 总数。
// 写侧一律落 3;4 仅作为历史遗留数据在读取/筛选时兼容,不再写入。
const WITHDRAWAL_INT: Record<WithdrawalStatus, number> = {
  pending: 0,
  approved: 1,
  completed: 2,
  failed: 3,
  rejected: 3,
}
/** 驳回/失败的终态集合:3=现行口径,4=旧版商城后台写入的历史数据 */
const WITHDRAWAL_REJECTED_INTS = [3, 4] as const
const WITHDRAWAL_STATUS_LIST = ['pending', 'approved', 'rejected', 'completed', 'failed'] as const
const isWithdrawalStatus = (s: string): s is WithdrawalStatus =>
  (WITHDRAWAL_STATUS_LIST as readonly string[]).includes(s)
const withdrawalStatusFromInt = (s: number): WithdrawalStatus => {
  if (s === 1) return 'approved'
  if (s === 2) return 'completed'
  if (s === 3 || s === 4) return 'rejected'
  return 'pending'
}
/**
 * 后台展示状态：status=3 同时承载审核驳回与审批后打款失败，必须结合 failureKind 细分。
 * 旧数据没有 failureKind，保持历史“已驳回”展示，避免把老回调失败单改错。
 */
export const withdrawalStatusForAdmin = (
  status: number,
  failureKind: string | null,
): WithdrawalStatus => {
  if (status === 3 && failureKind === 'payout_failed') return 'failed'
  return withdrawalStatusFromInt(status)
}

function mapProduct(r: ZhsProduct) {
  return {
    name: r.name ?? '',
    category: '',
    price: r.price ?? 0,
    stock: 0,
    sales: 0,
    desc: '',
    images: '',
    status: productStatusFromInt(r.status),
    type: r.type ?? '',
    denomination: '',
    denominationVip: '',
    denominationOperate: '',
    createdAt: r.createdAt.toISOString(),
  }
}

type WithdrawalSelectRow = {
  w: WithdrawalFlow
  username: string | null
  nickname: string | null
  reviewerUsername?: string | null
  reviewerNickname?: string | null
}

function mapWithdrawal(r: WithdrawalSelectRow) {
  const method = r.w.method
  const channel: 'alipay' | 'wechat' | 'bank' =
    method === 'wechat' ? 'wechat' : method === 'bank' ? 'bank' : 'alipay'
  const accountInfo = r.w.accountInfo as { account?: string } | null
  return {
    id: r.w.id,
    user: r.w.userId,
    userName: r.nickname ?? r.username ?? undefined,
    amount: r.w.amount,
    channel,
    account: accountInfo?.account ?? '',
    status: withdrawalStatusForAdmin(r.w.status, r.w.failureKind ?? null),
    createdAt: r.w.createdAt.toISOString(),
    reviewer: r.reviewerNickname ?? r.reviewerUsername ?? undefined,
    reviewerTime: r.w.processedAt ? r.w.processedAt.getTime() : undefined,
    outBillNo: r.w.partnerTradeNo ?? undefined,
    paymentNo: r.w.paymentNo ?? undefined,
    notes:
      r.w.failureKind === 'payout_failed'
        ? (r.w.failureReason ?? r.w.rejectReason ?? undefined)
        : (r.w.rejectReason ?? undefined),
    failureKind: r.w.failureKind ?? undefined,
    failureReason: r.w.failureReason ?? undefined,
    failedAt: r.w.failedAt ? r.w.failedAt.getTime() : undefined,
    failedBy: r.w.failedBy ?? undefined,
    returnReference: r.w.returnReference ?? undefined,
    weChatMsg: undefined,
    withdrawalTime: r.w.processedAt ? r.w.processedAt.getTime() : undefined,
    auditAmount: r.w.originalAmount,
  }
}

export const adminShopRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // 1. /api-groups — developerApiKeys 按 name 聚合
  server.get('/api-groups', async (_request: FastifyRequest, reply: FastifyReply) => {
    const rows = await db
      .select({
        name: developerApiKeys.name,
        apiCount: sql<number>`count(*)::int`,
        createdAt: sql<Date>`min(${developerApiKeys.createdAt})`,
      })
      .from(developerApiKeys)
      .groupBy(developerApiKeys.name)
      .orderBy(desc(sql`min(${developerApiKeys.createdAt})`))
    const list = rows.map((r) => ({
      id: r.name,
      name: r.name,
      description: '',
      apiCount: r.apiCount,
      createdAt: r.createdAt.toISOString(),
    }))
    return reply.send(success({ list }))
  })

  // 2. /shop/funds/accounts — zhihuiValueAccounts + zhihuiValueTransactions 聚合
  server.get('/shop/funds/accounts', async (_request: FastifyRequest, reply: FastifyReply) => {
    const rows = await db
      .select({
        userId: zhihuiValueAccounts.userId,
        balance: zhihuiValueAccounts.balanceCents,
        frozen: zhihuiValueAccounts.frozenCents,
        updatedAt: zhihuiValueAccounts.updatedAt,
        username: users.username,
        email: users.email,
        phone: users.phone,
      })
      .from(zhihuiValueAccounts)
      .leftJoin(users, eq(users.id, zhihuiValueAccounts.userId))

    const flows = await db
      .select({
        userId: zhihuiValueTransactions.userId,
        // 智汇值统一口径:充值/消耗都按绝对值累计,提现等负号流水不得把消耗合计抵小。
        // F-667:聚合必须落 ::bigint —— int4 在 2^31 处溢出,累加会静默回绕成负数
        totalRecharge: sql<number>`coalesce(sum(case when ${zhihuiValueTransactions.source} = ${ZHIHUI_VALUE_SOURCE.RECHARGE} then abs(${zhihuiValueTransactions.amountCents}) else 0 end), 0)::bigint`,
        totalConsume: sql<number>`coalesce(sum(case when ${zhihuiValueTransactions.source} = ${ZHIHUI_VALUE_SOURCE.CONSUME} then abs(${zhihuiValueTransactions.amountCents}) else 0 end), 0)::bigint`,
      })
      .from(zhihuiValueTransactions)
      .where(inArray(zhihuiValueTransactions.source, [ZHIHUI_VALUE_SOURCE.RECHARGE, ZHIHUI_VALUE_SOURCE.CONSUME]))
      .groupBy(zhihuiValueTransactions.userId)
    const flowMap = new Map(flows.map((f) => [f.userId, f]))

    const list = rows.map((r) => {
      const f = flowMap.get(r.userId)
      return {
        id: r.userId,
        user: r.username ?? r.email ?? r.phone ?? r.userId,
        balance: r.balance,
        frozen: r.frozen,
        // F-667: ::bigint 由 postgres.js 以字符串返回,出口统一收口成 number
        totalRecharge: toSafeCount(f?.totalRecharge),
        totalConsume: toSafeCount(f?.totalConsume),
        updatedAt: r.updatedAt.toISOString(),
      }
    })
    return reply.send(success({ list }))
  })

  // 3. /shop/products — zhsProduct CRUD + PATCH status
  const productQuerySchema = paginationSchema.extend({
    name: z.transform(emptyToUndefined).pipe(z.string().max(200).optional()),
    category: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
    status: z.transform(emptyToUndefined).pipe(z.string().max(20).optional()),
    type: z.transform(emptyToUndefined).pipe(z.string().max(50).optional()),
  })
  const productBodySchema = z.object({
    name: z.string().min(1).max(200),
    category: z.string().max(100).optional(),
    price: z.coerce.number().min(0),
    stock: z.coerce.number().int().min(0).optional(),
    sales: z.coerce.number().int().min(0).optional(),
    desc: z.string().optional(),
    images: z.string().optional(),
    status: productStatusSchema,
    type: z.string().max(50).optional(),
    denomination: z.string().optional(),
    denominationVip: z.string().optional(),
    denominationOperate: z.string().optional(),
  })

  server.get('/shop/products', async (request: FastifyRequest, reply: FastifyReply) => {
    const q = productQuerySchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const { page, pageSize, name, status, type } = q.data
    const conds: (SQL | undefined)[] = []
    if (name) conds.push(ilike(zhsProduct.name, `%${name}%`))
    if (status && isProductStatus(status)) conds.push(eq(zhsProduct.status, PRODUCT_INT[status]))
    if (type) conds.push(ilike(zhsProduct.type, `%${type}%`))
    const where = conds.length ? and(...conds) : undefined
    const listRows = await db
      .select()
      .from(zhsProduct)
      .where(where)
      .orderBy(desc(zhsProduct.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    const total =
      (
        await db
          .select({ c: sql<number>`count(*)::int` })
          .from(zhsProduct)
          .where(where)
      )[0]?.c ?? 0
    const list = listRows.map((r) => ({ id: String(r.id), ...mapProduct(r) }))
    return reply.send(success({ list, total }))
  })

  server.post('/shop/products', async (request: FastifyRequest, reply: FastifyReply) => {
    const b = productBodySchema.safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    const [row] = await db
      .insert(zhsProduct)
      .values({
        name: b.data.name,
        price: b.data.price,
        type: b.data.type,
        status: PRODUCT_INT[b.data.status],
      })
      .returning()
    // F-395:INSERT 返回空行 = 没落库,不得回 2xx 让后台以为保存成功
    if (!row) return reply.status(409).send(error(409, '商品创建失败,请重试'))
    return reply.status(201).send(success({ id: String(row.id), ...mapProduct(row) }))
  })

  server.get('/shop/products/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const [row] = await db
      .select()
      .from(zhsProduct)
      .where(eq(zhsProduct.id, Number(p.data.id)))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '商品不存在'))
    return reply.send(success({ id: String(row.id), ...mapProduct(row) }))
  })

  server.put('/shop/products/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const b = productBodySchema.partial().safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    const set: Partial<typeof zhsProduct.$inferInsert> = {}
    if (b.data.name !== undefined) set.name = b.data.name
    if (b.data.price !== undefined) set.price = b.data.price
    if (b.data.type !== undefined) set.type = b.data.type
    if (b.data.status !== undefined) set.status = PRODUCT_INT[b.data.status]
    // F-395:空对象 / 只有不可落库可选列 ⇒ 一行都不会变,不能回 200 假成功
    if (Object.keys(set).length === 0) return reply.status(400).send(error(400, '无可用更新字段'))
    set.updatedAt = new Date()
    const [row] = await db
      .update(zhsProduct)
      .set(set)
      .where(eq(zhsProduct.id, Number(p.data.id)))
      .returning()
    // F-395:UPDATE 返回空行 = 目标已被删除(并发),如实回 404
    if (!row) return reply.status(404).send(error(404, '商品不存在或已被删除'))
    return reply.send(success({ id: String(row.id), ...mapProduct(row) }))
  })

  server.patch(
    '/shop/products/:id/status',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      const b = z.object({ status: productStatusSchema }).safeParse(request.body)
      if (!b.success) return reply.status(400).send(error(400, '参数错误'))
      const [row] = await db
        .update(zhsProduct)
        .set({ status: PRODUCT_INT[b.data.status], updatedAt: new Date() })
        .where(eq(zhsProduct.id, Number(p.data.id)))
        .returning()
      // F-395:上下架写后判空,目标不在了就别回 200
      if (!row) return reply.status(404).send(error(404, '商品不存在或已被删除'))
      return reply.send(success({ id: String(row.id), status: productStatusFromInt(row.status) }))
    },
  )

  server.delete('/shop/products/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    const removed = await db
      .delete(zhsProduct)
      .where(eq(zhsProduct.id, Number(p.data.id)))
      .returning({ id: zhsProduct.id })
    return reply.send(success({ id: p.data.id, deleted: removed.length > 0 }))
  })

  // 4. /shop/withdrawals — withdrawalFlows CRUD + approve/reject
  const withdrawalQuerySchema = paginationSchema.extend({
    status: z.transform(emptyToUndefined).pipe(z.string().max(20).optional()),
    user: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
    outBillNo: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
    reviewer: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
    userName: z.transform(emptyToUndefined).pipe(z.string().max(100).optional()),
    minAmount: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
    maxAmount: z.transform(emptyToUndefined).pipe(z.coerce.number().int().optional()),
  })
  const withdrawalBodySchema = z.object({
    user: z.string().min(1),
    amount: z.coerce.number().int().positive(),
    channel: z.enum(['alipay', 'wechat', 'bank']),
    account: z.string().max(255),
    status: withdrawalStatusSchema.default('pending'),
  })
  // F-333:管理端 PUT 只允许改"待审单的账户信息",金额/归属/状态一律不可达。
  // strictObject:带了不可变字段直接 400,而不是被静默 strip 后照写。
  const withdrawalPatchSchema = z.strictObject({
    account: z.string().min(1).max(255),
    channel: z.enum(['alipay', 'wechat', 'bank']).optional(),
  })
  // 线下出款回单登记：只接受已审批(approved)单，登记后置 completed。
  const withdrawalCompleteSchema = z.strictObject({
    paymentNo: z.string().trim().min(4).max(64),
  })
  const withdrawalFailSchema = z.strictObject({
    reason: z.string().trim().min(4).max(200),
    returnReference: z
      .string()
      .trim()
      .min(4)
      .max(64)
      .regex(/^[A-Za-z0-9._:/-]+$/)
      .optional(),
  })
  // AI 回单识别只接收图片 data URI；不落盘、不写库，识别后由管理员确认再提交失败。
  const withdrawalAiReceiptSchema = z.strictObject({
    image: z
      .string()
      .min(100)
      .max(12 * 1024 * 1024),
  })
  // 回单号跨单冲突审计：列表只按 open/resolved 过滤，关键字命中商户单号/渠道回单号/被占用单号。
  const withdrawalConflictQuerySchema = paginationSchema.extend({
    status: z.enum(['open', 'resolved', 'all']).default('open'),
  })
  const withdrawalConflictResolveSchema = z.strictObject({
    note: z.string().trim().max(200).optional(),
  })

  server.get('/shop/withdrawals', async (request: FastifyRequest, reply: FastifyReply) => {
    const q = withdrawalQuerySchema.safeParse(request.query)
    if (!q.success) return reply.status(400).send(error(400, '参数错误'))
    const { page, pageSize, status, user, outBillNo, reviewer, userName, minAmount, maxAmount } =
      q.data
    const conds: (SQL | undefined)[] = []
    if (status && isWithdrawalStatus(status)) {
      // F-457:rejected/failed 都是同一终态(3),筛选须同时覆盖历史 4。
      // 新增 failure_kind 后，两类必须真分开：失败只查 payout_failed，驳回查 rejected 或无标记的历史单。
      if (status === 'failed') {
        conds.push(
          and(
            inArray(withdrawalFlows.status, [...WITHDRAWAL_REJECTED_INTS]),
            eq(withdrawalFlows.failureKind, 'payout_failed'),
          ),
        )
      } else if (status === 'rejected') {
        conds.push(
          and(
            inArray(withdrawalFlows.status, [...WITHDRAWAL_REJECTED_INTS]),
            or(eq(withdrawalFlows.failureKind, 'rejected'), isNull(withdrawalFlows.failureKind)),
          ),
        )
      } else conds.push(eq(withdrawalFlows.status, WITHDRAWAL_INT[status]))
    }
    if (outBillNo) conds.push(ilike(withdrawalFlows.partnerTradeNo, `%${outBillNo}%`))
    if (minAmount !== undefined) conds.push(sql`${withdrawalFlows.amount} >= ${minAmount}`)
    if (maxAmount !== undefined) conds.push(sql`${withdrawalFlows.amount} <= ${maxAmount}`)
    if (user) {
      // DB-35:email/phone 存密文,ilike 中缀不可用;降级为对应 lookup 精确匹配。
      // 未归一成有效联系方式时不添加该分支(username/nickname 模糊仍生效)。
      conds.push(
        or(
          ilike(users.username, `%${user}%`),
          ...(contactLookupForSearch('email', user)
            ? [eq(users.emailLookup, contactLookupForSearch('email', user)!)]
            : []),
          ...(contactLookupForSearch('phone', user)
            ? [eq(users.phoneLookup, contactLookupForSearch('phone', user)!)]
            : []),
        ),
      )
    }
    if (userName) conds.push(ilike(users.nickname, `%${userName}%`))
    if (reviewer) {
      conds.push(
        or(
          ilike(operatorUsers.username, `%${reviewer}%`),
          ilike(operatorUsers.nickname, `%${reviewer}%`),
        ),
      )
    }
    const where = conds.length ? and(...conds) : undefined
    const listRows = await db
      .select({
        w: withdrawalFlows,
        username: users.username,
        nickname: users.nickname,
        reviewerUsername: operatorUsers.username,
        reviewerNickname: operatorUsers.nickname,
      })
      .from(withdrawalFlows)
      .leftJoin(users, eq(users.id, withdrawalFlows.userId))
      .leftJoin(operatorUsers, eq(operatorUsers.id, withdrawalFlows.updatedBy))
      .where(where)
      .orderBy(desc(withdrawalFlows.createdAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize)
    const total =
      (
        await db
          .select({ c: sql<number>`count(*)::int` })
          .from(withdrawalFlows)
          .leftJoin(users, eq(users.id, withdrawalFlows.userId))
          .leftJoin(operatorUsers, eq(operatorUsers.id, withdrawalFlows.updatedBy))
          .where(where)
      )[0]?.c ?? 0
    const list = listRows.map(mapWithdrawal)
    return reply.send(success({ list, total }))
  })

  // 微信 SUCCESS 回调撞 payment_no 唯一索引后，事务回滚、回调 409；
  // 冲突记录单独落库，在这里给财务/运营一个可检索、可标记已核对的入口。
  server.get(
    '/shop/withdrawals/payment-conflicts',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const q = withdrawalConflictQuerySchema.safeParse(request.query)
      if (!q.success) return reply.status(400).send(error(400, '参数错误'))
      const { page, pageSize, status, search } = q.data
      const conds: SQL[] = []
      if (status !== 'all') conds.push(eq(withdrawalPaymentConflicts.status, status))
      if (search) {
        conds.push(
          or(
            ilike(withdrawalPaymentConflicts.outBillNo, `%${search}%`),
            ilike(withdrawalPaymentConflicts.transferBillNo, `%${search}%`),
            ilike(withdrawalPaymentConflicts.ownerPartnerTradeNo, `%${search}%`),
          ) as SQL,
        )
      }
      const where = conds.length ? and(...conds) : undefined
      const rows = await db
        .select()
        .from(withdrawalPaymentConflicts)
        .where(where)
        .orderBy(desc(withdrawalPaymentConflicts.lastSeenAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize)
      const total =
        (
          await db
            .select({ c: sql<number>`count(*)::int` })
            .from(withdrawalPaymentConflicts)
            .where(where)
        )[0]?.c ?? 0
      const list = rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        outBillNo: r.outBillNo,
        transferBillNo: r.transferBillNo,
        ownerFlowId: r.ownerFlowId,
        ownerPartnerTradeNo: r.ownerPartnerTradeNo,
        status: r.status,
        attemptCount: r.attemptCount,
        firstSeenAt: r.firstSeenAt.toISOString(),
        lastSeenAt: r.lastSeenAt.toISOString(),
        lastError: r.lastError,
        payload: r.payload,
        resolvedAt: r.resolvedAt?.toISOString() ?? null,
        resolvedBy: r.resolvedBy,
        resolutionNote: r.resolutionNote,
      }))
      return reply.send(success({ list, total }))
    },
  )

  server.post(
    '/shop/withdrawals/payment-conflicts/:id/resolve',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      if (!isUuidString(p.data.id)) return reply.status(404).send(error(404, '记录不存在'))
      const b = withdrawalConflictResolveSchema.safeParse(request.body ?? {})
      if (!b.success) return reply.status(400).send(error(400, '参数错误'))
      const [existing] = await db
        .select({
          id: withdrawalPaymentConflicts.id,
          status: withdrawalPaymentConflicts.status,
        })
        .from(withdrawalPaymentConflicts)
        .where(eq(withdrawalPaymentConflicts.id, p.data.id))
        .limit(1)
      if (!existing) return reply.status(404).send(error(404, '记录不存在'))
      if (existing.status === 'resolved') {
        return reply.send(success({ id: existing.id, status: 'resolved', idempotent: true }))
      }
      const updated = await db
        .update(withdrawalPaymentConflicts)
        .set({
          status: 'resolved',
          resolvedAt: new Date(),
          resolvedBy: request.userId ?? null,
          resolutionNote: b.data.note || null,
        })
        .where(
          and(
            eq(withdrawalPaymentConflicts.id, p.data.id),
            eq(withdrawalPaymentConflicts.status, 'open'),
          ),
        )
        .returning({ id: withdrawalPaymentConflicts.id })
      if (!updated[0]) {
        // 并发下另一个人刚标记完：按幂等成功返回，不把已核对单报成失败。
        const [again] = await db
          .select({ status: withdrawalPaymentConflicts.status })
          .from(withdrawalPaymentConflicts)
          .where(eq(withdrawalPaymentConflicts.id, p.data.id))
          .limit(1)
        if (again?.status === 'resolved') {
          return reply.send(success({ id: p.data.id, status: 'resolved', idempotent: true }))
        }
        return reply.status(409).send(error(409, '记录状态已变化，请刷新重试'))
      }
      return reply.send(success({ id: updated[0].id, status: 'resolved' }))
    },
  )

  server.get('/shop/withdrawals/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    if (!isUuidString(p.data.id)) return reply.status(404).send(error(404, '记录不存在'))
    const [row] = await db
      .select({
        w: withdrawalFlows,
        username: users.username,
        nickname: users.nickname,
        reviewerUsername: operatorUsers.username,
        reviewerNickname: operatorUsers.nickname,
      })
      .from(withdrawalFlows)
      .leftJoin(users, eq(users.id, withdrawalFlows.userId))
      .leftJoin(operatorUsers, eq(operatorUsers.id, withdrawalFlows.updatedBy))
      .where(eq(withdrawalFlows.id, p.data.id))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '记录不存在'))
    return reply.send(success(mapWithdrawal(row)))
  })

  server.post('/shop/withdrawals', async (request: FastifyRequest, reply: FastifyReply) => {
    const b = withdrawalBodySchema.safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    // F-455:直插表即建单等于凭空造出提现单 —— 后台只能建"待审核"单,资金动作必须与
    // 用户自助/开发者提现同口径:申请即从可用余额扣减并等额转入冻结。
    if (b.data.status !== 'pending')
      return reply.status(400).send(error(400, '管理端仅可创建待审核提现单'))
    const amount = b.data.amount
    try {
      const flow = await db.transaction(async (tx) => {
        // 行锁串行化同一用户的并发建单,再在事务内复核可用余额(禁止 TOCTOU 超发)
        const [margin] = await tx
          .select()
          .from(zhihuiValueAccounts)
          .where(eq(zhihuiValueAccounts.userId, b.data.user))
          .for('update')
          .limit(1)
        if (!margin || margin.balanceCents < amount)
          throw Object.assign(new Error('可用余额不足'), { statusCode: 409 })
        const [updated] = await tx
          .update(zhihuiValueAccounts)
          .set({
            balanceCents: sql`${zhihuiValueAccounts.balanceCents} - ${amount}`,
            frozenCents: sql`${zhihuiValueAccounts.frozenCents} + ${amount}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(zhihuiValueAccounts.userId, b.data.user),
              sql`${zhihuiValueAccounts.balanceCents} >= ${amount}`,
            ),
          )
          .returning({ balanceCents: zhihuiValueAccounts.balanceCents })
        if (!updated) throw Object.assign(new Error('可用余额不足'), { statusCode: 409 })
        const [row] = await tx
          .insert(withdrawalFlows)
          .values({
            userId: b.data.user,
            amount,
            originalAmount: amount,
            method: b.data.channel,
            accountInfo: { account: b.data.account },
            status: WITHDRAWAL_INT.pending,
            // F-455:后台单独立单号前缀,便于对账时区分来源
            partnerTradeNo: `ADMWD${Date.now()}-${randomUUID()}`,
          })
          .returning()
        if (!row) throw Object.assign(new Error('创建失败'), { statusCode: 500 })
        await tx.insert(zhihuiValueTransactions).values({
          userId: b.data.user,
          type: 'transfer',
          source: ZHIHUI_VALUE_SOURCE.WITHDRAW,
          amountCents: -amount,
          balanceAfterCents: updated.balanceCents,
          description: '管理端提现申请',
        })
        return row
      })
      return reply.status(201).send(success({ id: flow.id }))
    } catch (e) {
      const statusCode = (e as { statusCode?: number }).statusCode ?? 500
      if (statusCode < 500) {
        return reply.status(statusCode).send(error(statusCode, (e as Error).message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '创建失败'))
    }
  })

  server.put('/shop/withdrawals/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const b = withdrawalPatchSchema.safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    // 条件 UPDATE 只命中 pending 行:已批准/已完成的单不允许借这次 patch 改写任何字段。
    const [row] = await db
      .update(withdrawalFlows)
      .set({
        accountInfo: { account: b.data.account },
        ...(b.data.channel ? { method: b.data.channel } : {}),
        updatedAt: new Date(),
      })
      .where(
        and(eq(withdrawalFlows.id, p.data.id), eq(withdrawalFlows.status, WITHDRAWAL_INT.pending)),
      )
      .returning()
    if (!row) return reply.status(409).send(error(409, '提现单不存在或已不是待审状态'))
    return reply.send(success({ id: row.id }))
  })

  server.delete('/shop/withdrawals/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    const p = idParamSchema.safeParse(request.params)
    if (!p.success) return reply.status(400).send(error(400, '参数错误'))
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    try {
      const deleted = await db.transaction(async (tx) => {
        // F-455:删单必须与原资金动作对称 —— 先锁行再判状态,禁止无退款直接删行。
        const [flow] = await tx
          .select()
          .from(withdrawalFlows)
          .where(eq(withdrawalFlows.id, p.data.id))
          .for('update')
          .limit(1)
        // 已被删除(含重复 DELETE):幂等返回,不再退款
        if (!flow) return false
        // 已放款/已完成:资金已出账,删单必须走冲正,不能在这里凭空回填
        if (flow.status === WITHDRAWAL_INT.approved || flow.status === WITHDRAWAL_INT.completed) {
          throw Object.assign(new Error('已完成/已审批的提现单不可删除,请走冲正流程'), {
            statusCode: 409,
          })
        }
        // 仅 pending 占用了冻结资金;rejected/failed 在驳回链路已退回,删单不得重复退。
        if (flow.status === WITHDRAWAL_INT.pending) {
          if (!flow.userId)
            throw Object.assign(new Error('提现单归属用户已注销,需人工对账'), { statusCode: 409 })
          // 口径同驳回:可用余额按毛额(到账额 + 手续费)退回,冻结只释放净额
          const refundGross = flow.amount + (flow.fee ?? 0)
          const [refunded] = await tx
            .update(zhihuiValueAccounts)
            .set({
              balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${refundGross}`,
              frozenCents: sql`${zhihuiValueAccounts.frozenCents} - ${flow.amount}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(zhihuiValueAccounts.userId, flow.userId),
                sql`${zhihuiValueAccounts.frozenCents} >= ${flow.amount}`,
              ),
            )
            .returning({ userId: zhihuiValueAccounts.userId })
          // 冻结不足(如资金已被别处释放)拒绝删除,避免"删了单资金却没退"的半截态
          if (!refunded)
            throw Object.assign(new Error('冻结余额不足以退回,需人工对账'), { statusCode: 409 })
        }
        await tx.delete(withdrawalFlows).where(eq(withdrawalFlows.id, p.data.id))
        return true
      })
      return reply.send(success({ id: p.data.id, deleted }))
    } catch (e) {
      const statusCode = (e as { statusCode?: number }).statusCode ?? 500
      if (statusCode < 500) {
        return reply.status(statusCode).send(error(statusCode, (e as Error).message))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '删除失败'))
    }
  })

  server.post(
    '/shop/withdrawals/:id/approve',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      // P1 修复(2026-08-06): 审批通过只改 status 不回退冻结资金,导致 frozen 永久沉淀。
      // 事务内:① 条件 UPDATE pending→approved(防并发重复审批) ② 冻结资金实际转出(frozen -= amount)。
      const row = await db.transaction(async (tx) => {
        const [flow] = await tx
          .update(withdrawalFlows)
          .set({
            status: WITHDRAWAL_INT.approved,
            processedAt: new Date(),
            updatedBy: request.userId ?? null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(withdrawalFlows.id, p.data.id),
              eq(withdrawalFlows.status, WITHDRAWAL_INT.pending),
            ),
          )
          .returning()
        if (!flow) return undefined // 已被处理或不存在
        // flow.userId 可空(用户删除时 SET NULL),null 时无法更新余额,跳过(等待人工对账)
        if (flow.userId) {
          const [margin] = await tx
            .update(zhihuiValueAccounts)
            .set({
              frozenCents: sql`${zhihuiValueAccounts.frozenCents} - ${flow.amount}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(zhihuiValueAccounts.userId, flow.userId),
                sql`${zhihuiValueAccounts.frozenCents} >= ${flow.amount}`,
              ),
            )
            .returning()
          if (!margin) {
            // frozen 已被释放(如回调已处理),资金守恒不允许负数,整体回滚
            throw Object.assign(new Error('冻结资金不足,无法审批'), { statusCode: 400 })
          }
        }
        return flow
      })
      if (!row) return reply.status(404).send(error(404, '记录不存在或已处理'))
      return reply.send(success({ id: row.id, status: 'approved', reviewer: request.userId ?? '' }))
    },
  )

  // 线下出款回单登记：已审批(1) → 已完成(2)。不重复扣冻结、不再动余额；
  // 只登记真实转账回单号，避免运营线下打款后系统仍显示“待打款”而被重复打一次。
  server.post(
    '/shop/withdrawals/:id/complete',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
      const b = withdrawalCompleteSchema.safeParse(request.body)
      if (!b.success) return reply.status(400).send(error(400, '回单号需为 4-64 位'))

      const paymentNo = b.data.paymentNo
      // 同一回单号不能被两笔提现共用；否则对账时会把两次出款合并成一次。
      const [used] = await db
        .select({ id: withdrawalFlows.id })
        .from(withdrawalFlows)
        .where(
          and(
            eq(withdrawalFlows.paymentNo, paymentNo),
            eq(withdrawalFlows.status, WITHDRAWAL_INT.completed),
            ne(withdrawalFlows.id, p.data.id),
          ),
        )
        .limit(1)
      if (used) return reply.status(409).send(error(409, '该回单号已被其他提现单使用'))

      let updated: { id: string } | undefined
      try {
        const rows = await db
          .update(withdrawalFlows)
          .set({
            status: WITHDRAWAL_INT.completed,
            paymentNo,
            processedAt: new Date(),
            updatedBy: request.userId ?? null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(withdrawalFlows.id, p.data.id),
              eq(withdrawalFlows.status, WITHDRAWAL_INT.approved),
            ),
          )
          .returning()
        updated = rows[0]
      } catch (err) {
        // 存储层唯一索引兜底：另一笔并发登记抢先写入同一回单号时，转成可读 409 而不是 500。
        // drizzle 0.45 会把 PostgresError 包进 cause，必须沿链取 SQLSTATE；同时补一条冲突审计。
        if (isUniqueViolationOn(err, 'payment_no')) {
          let outBillNo = p.data.id
          try {
            const [target] = await db
              .select({ partnerTradeNo: withdrawalFlows.partnerTradeNo })
              .from(withdrawalFlows)
              .where(eq(withdrawalFlows.id, p.data.id))
              .limit(1)
            if (target?.partnerTradeNo) outBillNo = target.partnerTradeNo
          } catch (lookupErr) {
            request.log.error({ err: lookupErr }, '手工完成冲突占用单查询失败')
          }
          try {
            await recordWithdrawalPaymentConflict({
              kind: 'manual_payment_no',
              outBillNo,
              transferBillNo: paymentNo,
              payload: {
                source: 'admin_complete',
                flowId: p.data.id,
                paymentNo,
                operatorId: request.userId ?? null,
              },
              errorMessage: errorMessage(err),
            })
          } catch (auditErr) {
            request.log.error({ err: auditErr }, '手工完成回单冲突审计写入失败')
          }
          return reply.status(409).send(error(409, '该回单号已被其他提现单使用'))
        }
        throw err
      }
      if (updated) {
        return reply.send(
          success({ id: updated.id, status: 'completed', paymentNo, idempotent: false }),
        )
      }

      const [current] = await db
        .select({
          id: withdrawalFlows.id,
          status: withdrawalFlows.status,
          paymentNo: withdrawalFlows.paymentNo,
        })
        .from(withdrawalFlows)
        .where(eq(withdrawalFlows.id, p.data.id))
        .limit(1)
      if (!current) return reply.status(404).send(error(404, '记录不存在'))
      // 已用同一回单号登记过：幂等返回，允许运营重复点击/网络重试。
      if (current.status === WITHDRAWAL_INT.completed && current.paymentNo === paymentNo) {
        return reply.send(
          success({ id: current.id, status: 'completed', paymentNo, idempotent: true }),
        )
      }
      return reply
        .status(409)
        .send(error(409, '仅已审批待打款的提现单可登记回单；已完成单不可换号'))
    },
  )

  // AI 退回回单识别：只回填表单，不提交失败、不触发退款。
  // 图片先走本机 OCR（不依赖视觉模型额度），再把文字交文本模型结构化；原图不落盘。
  server.post(
    '/shop/withdrawals/:id/ai-return-receipt',
    { bodyLimit: MEDIA_BASE64_BODY_LIMIT },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
      const b = withdrawalAiReceiptSchema.safeParse(request.body)
      if (!b.success) return reply.status(400).send(error(400, '请上传 PNG/JPG/WebP 退回回单截图'))

      const [flow] = await db
        .select({
          id: withdrawalFlows.id,
          status: withdrawalFlows.status,
          amount: withdrawalFlows.amount,
          fee: withdrawalFlows.fee,
          originalAmount: withdrawalFlows.originalAmount,
          partnerTradeNo: withdrawalFlows.partnerTradeNo,
        })
        .from(withdrawalFlows)
        .where(eq(withdrawalFlows.id, p.data.id))
        .limit(1)
      if (!flow) return reply.status(404).send(error(404, '记录不存在'))
      if (flow.status !== WITHDRAWAL_INT.approved) {
        return reply.status(409).send(error(409, '仅已审批待打款的提现单可识别退回回单'))
      }

      const expectedAmountCents = flow.originalAmount || flow.amount + flow.fee
      let extraction
      try {
        extraction = await extractWithdrawalReturnReceipt(b.data.image, expectedAmountCents)
      } catch (err) {
        if (isAppError(err)) {
          return reply.status(err.statusCode).send(error(err.statusCode, err.message))
        }
        request.log.error({ err }, 'AI 退回回单识别失败')
        return reply.status(502).send(error(502, 'AI 识别失败，请手动填写退回凭证号'))
      }

      let duplicate: {
        flowId: string
        outBillNo: string | null
      } | null = null
      if (extraction.returnReference) {
        const [used] = await db
          .select({
            id: withdrawalFlows.id,
            partnerTradeNo: withdrawalFlows.partnerTradeNo,
          })
          .from(withdrawalFlows)
          .where(
            and(
              eq(withdrawalFlows.returnReference, extraction.returnReference),
              ne(withdrawalFlows.id, flow.id),
            ),
          )
          .limit(1)
        if (used) {
          duplicate = {
            flowId: used.id,
            outBillNo: used.partnerTradeNo ?? null,
          }
        }
      }

      const amountMatches =
        extraction.amount === null
          ? null
          : Math.abs(Math.round(extraction.amount * 100) - expectedAmountCents) <= 1

      return reply.send(
        success({
          extraction,
          checks: {
            expectedAmountCents,
            amountMatches,
            duplicate: Boolean(duplicate),
            duplicateFlowId: duplicate?.flowId ?? null,
            duplicateOutBillNo: duplicate?.outBillNo ?? null,
            confidenceLow: extraction.confidence < 70,
          },
          outBillNo: flow.partnerTradeNo ?? null,
        }),
      )
    },
  )

  // 线下出款失败登记：已审批(1) → 失败(3)，按毛额退回作者可用余额。
  // 审批时已释放冻结，所以这里只加回 token，不再动 frozen；只在确认渠道已退回后登记。
  server.post(
    '/shop/withdrawals/:id/fail',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      if (!isUuidString(p.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
      const b = withdrawalFailSchema.safeParse(request.body)
      if (!b.success)
        return reply
          .status(400)
          .send(error(400, '失败原因需为 4-200 字；退回凭证号需为 4-64 位字母、数字或 . _ : / -'))

      let row
      try {
        row = await failWithdrawal(
          p.data.id,
          b.data.reason,
          request.userId ?? null,
          b.data.returnReference ?? null,
        )
      } catch (e) {
        const statusCode = (e as { statusCode?: number }).statusCode ?? 500
        if (statusCode < 500) {
          return reply.status(statusCode).send(error(statusCode, (e as Error).message))
        }
        // 退回凭证号已登记到另一笔提现：事务已回滚，退款没有发生；补一条审计并回可读 409。
        if (b.data.returnReference && isUniqueViolationOn(e, 'return_reference')) {
          let outBillNo = p.data.id
          try {
            const [target] = await db
              .select({ partnerTradeNo: withdrawalFlows.partnerTradeNo })
              .from(withdrawalFlows)
              .where(eq(withdrawalFlows.id, p.data.id))
              .limit(1)
            if (target?.partnerTradeNo) outBillNo = target.partnerTradeNo
          } catch (lookupErr) {
            request.log.error({ err: lookupErr }, '退回凭证冲突占用单查询失败')
          }
          try {
            await recordWithdrawalPaymentConflict({
              kind: 'return_reference',
              outBillNo,
              transferBillNo: b.data.returnReference,
              payload: {
                source: 'admin_fail',
                flowId: p.data.id,
                returnReference: b.data.returnReference,
                reason: b.data.reason,
                operatorId: request.userId ?? null,
              },
              errorMessage: errorMessage(e),
            })
          } catch (auditErr) {
            request.log.error({ err: auditErr }, '退回凭证冲突审计写入失败')
          }
          return reply.status(409).send(error(409, '该退回凭证号已登记到其他提现单，需核对'))
        }
        request.log.error(e)
        return reply.status(500).send(error(500, '登记打款失败'))
      }
      if (row) {
        return reply.send(
          success({
            id: row.id,
            status: 'failed',
            reason: b.data.reason,
            failureReason: row.failureReason ?? null,
            returnReference: row.returnReference ?? null,
            idempotent: false,
          }),
        )
      }

      const [current] = await db
        .select({
          id: withdrawalFlows.id,
          status: withdrawalFlows.status,
          rejectReason: withdrawalFlows.rejectReason,
          failureReason: withdrawalFlows.failureReason,
          returnReference: withdrawalFlows.returnReference,
        })
        .from(withdrawalFlows)
        .where(eq(withdrawalFlows.id, p.data.id))
        .limit(1)
      if (!current) return reply.status(404).send(error(404, '记录不存在'))
      if (current.status === WITHDRAWAL_INT.completed)
        return reply.status(409).send(error(409, '该提现已完成打款，不能登记失败'))
      // 已用同一失败原因登记过：幂等返回，避免网络重试再报错；不会再退一次款。
      if (
        current.status === WITHDRAWAL_INT.rejected &&
        (current.failureReason ?? current.rejectReason) === b.data.reason
      ) {
        return reply.send(
          success({
            id: current.id,
            status: 'failed',
            reason: b.data.reason,
            failureReason: current.failureReason ?? current.rejectReason ?? null,
            returnReference: current.returnReference ?? null,
            idempotent: true,
          }),
        )
      }
      return reply
        .status(409)
        .send(error(409, '仅已审批待打款的提现单可登记失败；待审核单请走驳回'))
    },
  )

  server.post(
    '/shop/withdrawals/:id/reject',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const p = idParamSchema.safeParse(request.params)
      if (!p.success) return reply.status(400).send(error(400, '参数错误'))
      const b = z.object({ notes: z.string().max(500).optional() }).safeParse(request.body)
      if (!b.success) return reply.status(400).send(error(400, '参数错误'))
      // P1 修复(2026-08-06): 驳回只改 status 不退还冻结,导致用户余额永久卡死。
      // F-406 口径:申请时余额按毛额扣减(amount + fee),冻结只记净额;驳回必须按毛额退回,
      // 否则 2% 手续费会在失败/驳回时凭空蒸发。
      const row = await db.transaction(async (tx) => {
        const [flow] = await tx
          .update(withdrawalFlows)
          .set({
            status: WITHDRAWAL_INT.rejected,
            rejectReason: b.data.notes ?? null,
            failureReason: null,
            failureKind: 'rejected',
            failedAt: new Date(),
            failedBy: request.userId ?? null,
            processedAt: new Date(),
            updatedBy: request.userId ?? null,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(withdrawalFlows.id, p.data.id),
              eq(withdrawalFlows.status, WITHDRAWAL_INT.pending),
            ),
          )
          .returning()
        if (!flow) return undefined // 已被处理或不存在
        if (flow.userId) {
          const refundGross = flow.amount + (flow.fee ?? 0)
          const [margin] = await tx
            .update(zhihuiValueAccounts)
            .set({
              balanceCents: sql`${zhihuiValueAccounts.balanceCents} + ${refundGross}`,
              frozenCents: sql`${zhihuiValueAccounts.frozenCents} - ${flow.amount}`,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(zhihuiValueAccounts.userId, flow.userId),
                sql`${zhihuiValueAccounts.frozenCents} >= ${flow.amount}`,
              ),
            )
            .returning()
          if (!margin) {
            // frozen 已被释放(如回调已处理),资金守恒不允许负数,整体回滚
            throw Object.assign(new Error('冻结资金不足,无法驳回'), { statusCode: 400 })
          }
        }
        return flow
      })
      if (!row) return reply.status(404).send(error(404, '记录不存在或已处理'))
      return reply.send(success({ id: row.id, status: 'rejected', reviewer: request.userId ?? '' }))
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
