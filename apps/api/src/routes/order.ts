// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply, FastifyBaseLogger } from 'fastify'
import { z } from 'zod'
import { isUuidString } from '../utils/uuid.js'
import { checkAuth } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
import {
  createOrder,
  findOrderById,
  findOrderByOrderNo,
  cancelOrder,
  findOrders,
  createPayment,
  findPaymentById,
  cancelPayment,
  findPayments,
  applyRefund,
  findRefundById,
  processRefund,
  handleRefund,
  findRefunds,
  findInvoiceTitles,
  createInvoiceTitle,
  updateInvoiceTitle,
  deleteInvoiceTitle,
  createInvoiceApplication,
  updateInvoiceApplication,
  findInvoiceApplicationById,
  deleteInvoiceApplication,
  findInvoiceApplications,
} from '../db/order-queries.js'
import { eq, and, sql, gte, desc, inArray } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import {
  eduOrders,
  eduRefunds,
  eduInvoiceTitles,
  users,
  vipLevels,
  developerPricing,
  orders as ordersTable,
  zhsOrder,
} from '@ihui/database'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { batchWriteOutcome } from '../utils/batch-outcome.js'
import { completeOrderWithSaga, refundOrder } from '../services/order-service.js'
import { logAction } from '../services/audit-service.js'

const ADMIN_ROLE_ID = 1

// =============================================================================
// P1 安全修复(2026-08-02):订单金额服务端反查
// 根据 orderType + targetId 从 DB 查询真实价格,覆盖客户端传入的 payAmount。
// 已接入 orderType:
// - '2':VIP 等级(vipLevels.price,单位:分 → 转元)
// - '5':开发者套餐(developerPricing.price,单位:元)
// 未接入 orderType(如 course/agent_package/token_recharge 等):
// 价格来源复杂(依赖课程/Agent/充值套餐表),返回 null 由客户端金额 + 自洽性校验兜底。
// =============================================================================

async function resolveOrderAmount(
  orderType: string,
  targetId: string | null | undefined,
  log: FastifyBaseLogger,
  userId: string,
): Promise<{ payAmount: string; originalPrice: string; discountAmount: string } | null> {
  if (!targetId) return null
  if (orderType === '2') {
    const [row] = await db
      .select({ price: vipLevels.price, status: vipLevels.status })
      .from(vipLevels)
      .where(and(eq(vipLevels.id, targetId), eq(vipLevels.status, 1)))
      .limit(1)
    if (!row) {
      log.warn({ orderType, targetId, userId }, 'VIP 等级不存在或已下架,使用客户端金额')
      return null
    }
    const priceYuan = (row.price / 100).toFixed(2)
    return { payAmount: priceYuan, originalPrice: priceYuan, discountAmount: '0.00' }
  }
  if (orderType === '5') {
    const [row] = await db
      .select({ price: developerPricing.price, status: developerPricing.status })
      .from(developerPricing)
      .where(and(eq(developerPricing.id, targetId), eq(developerPricing.status, 1)))
      .limit(1)
    if (!row) {
      log.warn({ orderType, targetId, userId }, '开发者套餐不存在或已下架,使用客户端金额')
      return null
    }
    const priceYuan = Number(row.price).toFixed(2)
    return { payAmount: priceYuan, originalPrice: priceYuan, discountAmount: '0.00' }
  }
  // 未接入 orderType 返回 null,由客户端金额 + 自洽性校验兜底
  return null
}

// =============================================================================
// Zod schemas
// =============================================================================

const idParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) })
const orderNoParamSchema = z.object({ orderNo: z.string().min(1, '订单号不能为空') })

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}

const listOrdersQuery = z.object({
  ...paginationQuery,
  status: z.transform(emptyToUndefined).pipe(z.string().max(16).optional()),
  orderType: z.transform(emptyToUndefined).pipe(z.string().max(32).optional()),
  orderNo: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
})

const listPaymentsQuery = z.object({
  ...paginationQuery,
  status: z.transform(emptyToUndefined).pipe(z.string().max(16).optional()),
  orderId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
})

const listRefundsQuery = z.object({
  ...paginationQuery,
  status: z.transform(emptyToUndefined).pipe(z.string().max(16).optional()),
  orderId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
})

const listInvoiceAppsQuery = z.object({
  ...paginationQuery,
  status: z.transform(emptyToUndefined).pipe(z.string().max(16).optional()),
})

const priceSchema = z
  .string()
  .regex(/^\d+(\.\d{1,2})?$/, '价格格式错误')
  .optional()

const createOrderSchema = z.object({
  orderType: z.string().min(1).max(32),
  targetId: z.string().max(64).nullable().optional(),
  targetTitle: z.string().max(200).nullable().optional(),
  quantity: z.number().int().min(1).optional(),
  originalPrice: priceSchema,
  discountAmount: priceSchema,
  payAmount: priceSchema,
  payType: z.string().max(50).nullable().optional(),
  remark: z.string().max(500).nullable().optional(),
})

const createPaymentSchema = z.object({
  payType: z.string().min(1).max(50),
  payAmount: priceSchema,
  payUrl: z.string().max(500).nullable().optional(),
})

const applyRefundSchema = z.object({
  reason: z.string().max(500).nullable().optional(),
  refundAmount: priceSchema,
  refundType: z.string().max(32).optional(),
})

const processRefundSchema = z.object({
  status: z.enum(['approved', 'rejected']),
  processMessage: z.string().max(500).nullable().optional(),
})

const handleRefundSchema = z.object({
  status: z.enum(['processing', 'completed', 'failed']),
  handleMessage: z.string().max(500).nullable().optional(),
})

const invoiceTitleBodySchema = z.object({
  title: z.string().min(1).max(200),
  titleType: z.string().max(16).optional(),
  taxNo: z.string().max(50).nullable().optional(),
  bank: z.string().max(200).nullable().optional(),
  bankAccount: z.string().max(50).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
})

const updateInvoiceTitleSchema = invoiceTitleBodySchema.partial()

const createInvoiceAppSchema = z.object({
  orderId: z.uuid().nullable().optional(),
  invoiceType: z.string().max(16).optional(),
  titleId: z.uuid().nullable().optional(),
  amount: priceSchema,
  email: z.string().max(100).nullable().optional(),
  remark: z.string().max(500).nullable().optional(),
})

const updateInvoiceAppSchema = z.object({
  invoiceType: z.string().max(16).optional(),
  titleId: z.uuid().nullable().optional(),
  amount: priceSchema,
  email: z.string().max(100).nullable().optional(),
  remark: z.string().max(500).nullable().optional(),
  status: z.string().max(16).optional(),
})

const invoiceAppStatusSchema = z.object({
  status: z.enum(['approved', 'rejected', 'invoicing', 'invoiced', 'canceled']),
})

// Saga 订单完成请求：orderNo + 可选 tradeNo
const completeOrderSagaSchema = z.object({
  orderNo: z.string().min(1).max(64),
  tradeNo: z.string().max(128).optional(),
})

const batchCancelSchema = z.object({
  ids: z.array(z.uuid()).min(1, '至少选择 1 条').max(100, '单次最多 100 条'),
})

// G-962 批7:POST /admin/orders 手工建单(zhs_order),payload 形状对齐 OrdersTab.tsx 表单
const createZhsOrderBody = z.object({
  userId: z.string().min(1).max(64),
  outTradeNo: z.string().min(1).max(64),
  openId: z.string().max(100).optional(),
  amount: z.number().min(0),
  productId: z.string().max(64).optional(),
  refundReason: z.string().max(255).optional(),
})

// =============================================================================
// 响应 schema 片段（data 字段统一 additionalProperties: true 防 fast-json-stringify 剥离）
// =============================================================================

const okResponse = {
  200: {
    type: 'object',
    properties: {
      code: { type: 'number' },
      message: { type: 'string' },
      data: { type: 'object', additionalProperties: true },
    },
  },
  400: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
  401: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
  403: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
  404: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
  409: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
}

const createdResponse = {
  201: {
    type: 'object',
    properties: {
      code: { type: 'number' },
      message: { type: 'string' },
      data: { type: 'object', additionalProperties: true },
    },
  },
  400: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
  401: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
  403: { type: 'object', properties: { code: { type: 'number' }, message: { type: 'string' } } },
}

// =============================================================================
// 用户路由（前缀 /api，需登录）
// =============================================================================

export const orderRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await checkAuth(request, reply))) return
  })

  // ===== 订单 =====

  // POST /orders - 创建订单
  // 2026-07-24 安全审计:金额客户端可控风险(CWE-841)
  // 当前 payAmount/originalPrice/discountAmount 从客户端 body 传入,service 层直接写入 DB。
  // 攻击者可篡改 payAmount=0.01 购买高价商品。
  // 修复建议:生产环境应在 service 层根据 orderType+targetId 服务端查询真实价格,
  // 忽略客户端传入的 payAmount。当前最小侵入防护:校验金额合理性。
  server.post(
    '/orders',
    {
      schema: {
        summary: '创建订单',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: createdResponse,
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = createOrderSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // P1 安全修复(2026-08-02):金额服务端反查,覆盖客户端传入的 payAmount/originalPrice/discountAmount
      // 防止攻击者篡改金额(如 payAmount=0.01 购买高价 VIP)。VIP/Developer 高频类型已接入,
      // 其他类型保留客户端金额 + 金额自洽性校验兜底。
      const realAmount = await resolveOrderAmount(
        parsed.data.orderType,
        parsed.data.targetId,
        request.log,
        request.userId!,
      )
      const orderData = realAmount
        ? {
            ...parsed.data,
            payAmount: realAmount.payAmount,
            originalPrice: realAmount.originalPrice,
            discountAmount: realAmount.discountAmount,
          }
        : parsed.data
      // 2026-07-24 安全防护:校验金额合理性(防 0 元购 + 防负数)
      const payAmount = parseFloat(orderData.payAmount ?? '0')
      const originalPrice = parseFloat(orderData.originalPrice ?? '0')
      const discountAmount = parseFloat(orderData.discountAmount ?? '0')
      if (payAmount < 0.01) {
        return reply.status(400).send(error(400, '支付金额不能小于 0.01 元'))
      }
      if (originalPrice > 0 && payAmount > originalPrice) {
        return reply.status(400).send(error(400, '支付金额不能超过原价'))
      }
      if (discountAmount > originalPrice) {
        return reply.status(400).send(error(400, '折扣金额不能超过原价'))
      }
      // P0 金额客户端可控加固(2026-08-01):强制三者自洽 originalPrice - discountAmount = payAmount,
      // 防止攻击者传入自相矛盾的三元组绕过校验。
      if (originalPrice > 0 && Math.abs(originalPrice - discountAmount - payAmount) > 0.001) {
        return reply.status(400).send(error(400, '金额自洽性校验失败:原价 - 折扣 = 实付'))
      }
      // P0 风控覆盖(2026-09-06):普通订单创建接入风控引擎,DENY 阻断刷单/异常下单
      const risk = server.riskEngine.evaluateRisk({
        userId: request.userId!,
        ip: request.ip,
        deviceFingerprint: (request.headers['x-device-fingerprint'] as string) ?? undefined,
        amount: Math.round(payAmount * 100),
      })
      if (risk.action === 'DENY') {
        request.log.warn({ userId: request.userId, hits: risk.hits }, '下单被风控拒绝')
        return reply.status(403).send(error(403, '下单请求被风控拦截,请联系客服'))
      }
      const order = await createOrder({ userId: request.userId!, ...orderData })
      return reply.status(201).send(success({ order }))
    },
  )

  // GET /orders/me - 我的订单
  server.get(
    '/orders/me',
    {
      schema: {
        summary: '我的订单',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
            orderType: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listOrdersQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findOrders({ ...parsed.data, userId: request.userId! })
      // BUG-65 修复:findOrders 实查 edu_orders 表,列名为 payAmount/payTime/refundTime,
      // 但前端共享契约 Order 期望 amount/paidAt/refundedAt。此处补齐这三字段,避免前端读 order.amount
      // 恒为 undefined 而金额渲染占位符。payAmount/payTime/refundTime 原字段保留,旧消费方不受影响。
      const list = result.list.map((o) => ({
        ...o,
        amount: o.payAmount !== null && o.payAmount !== undefined ? Number(o.payAmount) : 0,
        paidAt: o.payTime !== null && o.payTime !== undefined ? o.payTime.toISOString() : null,
        refundedAt:
          o.refundTime !== null && o.refundTime !== undefined ? o.refundTime.toISOString() : null,
      }))
      return reply.send(
        success({ list, total: result.total, page: result.page, pageSize: result.pageSize }),
      )
    },
  )

  // GET /order-log - 订单操作日志(G-962 B8;mobile-rn OrderLogScreen 消费 data 数组)
  // 数据源:orders 生命周期时间戳(创建/支付/取消/退款);库内无独立订单日志表,不做物流伪造。
  server.get(
    '/order-log',
    { schema: { summary: '订单操作日志', tags: ['order'], response: okResponse } },
    async (request, reply) => {
      const rows = await db
        .select()
        .from(ordersTable)
        .where(eq(ordersTable.userId, request.userId!))
        .orderBy(desc(ordersTable.createdAt))
        .limit(100)
      const list: Array<{
        id: string
        action: string
        operator: string
        time: string
        note: string
      }> = []
      for (const o of rows) {
        const note = o.targetTitle ? `${o.orderNo} ${o.targetTitle}` : o.orderNo
        list.push({
          id: `${o.id}-created`,
          action: '创建订单',
          operator: '用户',
          time: o.createdAt.toISOString(),
          note,
        })
        if (o.paidAt)
          list.push({
            id: `${o.id}-paid`,
            action: '支付成功',
            operator: '系统',
            time: o.paidAt.toISOString(),
            note,
          })
        if (o.cancelTime)
          list.push({
            id: `${o.id}-cancelled`,
            action: '取消订单',
            operator: '用户',
            time: o.cancelTime.toISOString(),
            note,
          })
        if (o.refundTime)
          list.push({
            id: `${o.id}-refunded`,
            action: '订单退款',
            operator: '系统',
            time: o.refundTime.toISOString(),
            note,
          })
      }
      list.sort((a, b) => b.time.localeCompare(a.time))
      return reply.send(success(list))
    },
  )

  // GET /order-track - 订单跟踪(G-962 B8;mobile-rn OrderTrackScreen 消费 data 数组)
  // 数据源:orders 当前履约状态;库内无物流轨迹表,location 留空,不伪造中转地。
  server.get(
    '/order-track',
    { schema: { summary: '订单跟踪', tags: ['order'], response: okResponse } },
    async (request, reply) => {
      const rows = await db
        .select()
        .from(ordersTable)
        .where(eq(ordersTable.userId, request.userId!))
        .orderBy(desc(ordersTable.createdAt))
        .limit(100)
      const statusLabel: Record<string, string> = {
        pending: '待支付',
        paid: '已支付',
        completed: '已完成',
        cancelled: '已取消',
        refunded: '已退款',
        failed: '失败',
      }
      const list = rows.map((o) => ({
        id: o.id,
        status: statusLabel[o.status] ?? o.status,
        time: (o.updatedAt ?? o.createdAt).toISOString(),
        location: '',
        desc: o.targetTitle ? `${o.orderNo} ${o.targetTitle}` : o.orderNo,
      }))
      return reply.send(success(list))
    },
  )

  // GET /orders/:orderNo - 订单详情(支持 orderNo 订单号或 UUID id 查询,仅本人或管理员)
  server.get(
    '/orders/:orderNo',
    { schema: { summary: '订单详情', tags: ['order'], response: okResponse } },
    async (request, reply) => {
      const parsed = orderNoParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // 先按 orderNo 查,找不到再按 UUID id 查(兼容历史客户端用 id 调用)
      // 非 UUID 形态(如路径误拼 /orders/list)不得进 uuid 列查询,否则 Postgres 22P02 → 500,应落 404
      const order =
        (await findOrderByOrderNo(parsed.data.orderNo)) ??
        (isUuidString(parsed.data.orderNo) ? await findOrderById(parsed.data.orderNo) : undefined)
      if (!order) return reply.status(404).send(error(404, '订单不存在'))
      const roleId = request.jwtPayload?.roleId ?? 0
      if (order.userId !== request.userId && roleId < ADMIN_ROLE_ID) {
        return reply.status(403).send(error(403, '无权访问该订单'))
      }
      return reply.send(success({ order }))
    },
  )

  // POST /orders/:id/cancel - 取消订单
  server.post(
    '/orders/:id/cancel',
    {
      schema: { summary: '取消订单', tags: ['order'], response: okResponse },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findOrderById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '订单不存在'))
      // 2026-08-01 P1 修复:原代码仅允许订单归属人取消,admin 无法取消异常订单。
      // 改为:订单归属人 OR 管理员(roleId >= ADMIN_ROLE_ID)可取消,与 /orders/:id/refund 权限对齐。
      const roleId = request.jwtPayload?.roleId ?? 0
      if (existing.userId !== request.userId && roleId < ADMIN_ROLE_ID) {
        return reply.status(403).send(error(403, '无权操作'))
      }
      if (existing.status !== 'pending')
        return reply.status(400).send(error(400, '订单状态不允许取消'))
      const order = await cancelOrder(parsed.data.id)
      return reply.send(success({ order }))
    },
  )

  // POST /orders/:id/refund - 申请退款
  server.post(
    '/orders/:id/refund',
    {
      schema: {
        summary: '申请退款',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = applyRefundSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const res = await applyRefund({
        orderId: parsed.data.id,
        userId: request.userId!,
        ...body.data,
      })
      if (res.reason === 'order_not_found') return reply.status(404).send(error(404, '订单不存在'))
      if (res.reason === 'order_not_paid')
        return reply.status(400).send(error(400, '订单未支付, 无法退款'))
      if (res.reason === 'refund_already_exists')
        return reply.status(409).send(error(409, '该订单已有退款申请'))
      return reply.send(success({ refund: res.refund }))
    },
  )

  // ===== 支付 =====

  // POST /orders/:id/payment - 创建支付
  server.post(
    '/orders/:id/payment',
    {
      schema: {
        summary: '创建支付',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = createPaymentSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const res = await createPayment({
        orderId: parsed.data.id,
        userId: request.userId!,
        ...body.data,
      })
      if (res.reason === 'order_not_found') return reply.status(404).send(error(404, '订单不存在'))
      if (res.reason === 'order_not_pending')
        return reply.status(400).send(error(400, '订单状态不允许支付'))
      return reply.send(success({ payment: res.payment }))
    },
  )

  // GET /payments/me - 我的支付记录
  server.get(
    '/payments/me',
    {
      schema: {
        summary: '我的支付记录',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listPaymentsQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findPayments({ ...parsed.data, userId: request.userId! })
      return reply.send(success(result))
    },
  )

  // GET /payments/:id - 支付状态
  server.get(
    '/payments/:id',
    { schema: { summary: '支付状态', tags: ['order'], response: okResponse } },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const payment = await findPaymentById(parsed.data.id)
      if (!payment) return reply.status(404).send(error(404, '支付记录不存在'))
      // P1 修复(2026-08-06): 支付记录按 id 查询前校验归属,防 IDOR 越权读取他人支付记录(管理员除外)
      const isAdmin = (request.jwtPayload?.roleId ?? 0) >= ADMIN_ROLE_ID
      if (!isAdmin && payment.userId !== request.userId) {
        return reply.status(403).send(error(403, '无权访问该支付记录'))
      }
      return reply.send(success({ payment }))
    },
  )

  // POST /payments/:id/cancel - 取消支付
  server.post(
    '/payments/:id/cancel',
    {
      schema: { summary: '取消支付', tags: ['order'], response: okResponse },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findPaymentById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '支付记录不存在'))
      if (existing.userId !== request.userId) return reply.status(403).send(error(403, '无权操作'))
      if (existing.status === 'paid' || existing.status === 'cancelled') {
        return reply.status(400).send(error(400, '支付状态不允许取消'))
      }
      const payment = await cancelPayment(parsed.data.id)
      return reply.send(success({ payment }))
    },
  )

  // ===== 退款 =====

  // GET /refunds/me - 我的退款记录
  server.get(
    '/refunds/me',
    {
      schema: {
        summary: '我的退款记录',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listRefundsQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findRefunds({ ...parsed.data, userId: request.userId! })
      return reply.send(success(result))
    },
  )

  // 注: GET /refunds/:id 已由 refund-audit.ts 真实实现(含审核记录与订单信息),此处不再重复注册

  // ===== 发票抬头 =====

  // GET /invoices/titles - 发票抬头列表
  server.get(
    '/invoices/titles',
    {
      schema: {
        summary: '发票抬头列表',
        tags: ['order'],
        querystring: { type: 'object', properties: { titleType: { type: 'string' } } },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const { titleType } = z.object({ titleType: z.string().optional() }).parse(request.query)
      const list = await findInvoiceTitles(request.userId!, titleType)
      return reply.send(success({ list }))
    },
  )

  // POST /invoices/titles - 创建发票抬头
  server.post(
    '/invoices/titles',
    {
      schema: {
        summary: '创建发票抬头',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: createdResponse,
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = invoiceTitleBodySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const title = await createInvoiceTitle({ userId: request.userId!, ...parsed.data })
      return reply.status(201).send(success({ title }))
    },
  )

  // PUT /invoices/titles/:id - 更新发票抬头
  server.put(
    '/invoices/titles/:id',
    {
      schema: {
        summary: '更新发票抬头',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = updateInvoiceTitleSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      // P1 修复(2026-08-06): 更新发票抬头前校验归属,防 IDOR 越权修改他人抬头(管理员除外)
      const isAdmin = (request.jwtPayload?.roleId ?? 0) >= ADMIN_ROLE_ID
      const [existingTitle] = await db
        .select({ userId: eduInvoiceTitles.userId })
        .from(eduInvoiceTitles)
        .where(eq(eduInvoiceTitles.id, parsed.data.id))
        .limit(1)
      if (!existingTitle) return reply.status(404).send(error(404, '发票抬头不存在'))
      if (!isAdmin && existingTitle.userId !== request.userId) {
        return reply.status(403).send(error(403, '无权操作'))
      }
      const title = await updateInvoiceTitle(parsed.data.id, body.data)
      if (!title) return reply.status(404).send(error(404, '发票抬头不存在'))
      return reply.send(success({ title }))
    },
  )

  // DELETE /invoices/titles/:id - 删除发票抬头
  server.delete(
    '/invoices/titles/:id',
    { schema: { summary: '删除发票抬头', tags: ['order'], response: okResponse } },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // P1 修复(2026-08-06): 删除发票抬头前校验归属,防 IDOR 越权删除他人抬头(管理员除外)
      const isAdmin = (request.jwtPayload?.roleId ?? 0) >= ADMIN_ROLE_ID
      const [existingTitle] = await db
        .select({ userId: eduInvoiceTitles.userId })
        .from(eduInvoiceTitles)
        .where(eq(eduInvoiceTitles.id, parsed.data.id))
        .limit(1)
      if (!existingTitle) return reply.status(404).send(error(404, '发票抬头不存在'))
      if (!isAdmin && existingTitle.userId !== request.userId) {
        return reply.status(403).send(error(403, '无权操作'))
      }
      const removed = await deleteInvoiceTitle(parsed.data.id)
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    },
  )

  // ===== 发票申请 =====

  // GET /invoices/applications - 我的发票申请
  server.get(
    '/invoices/applications',
    {
      schema: {
        summary: '我的发票申请',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listInvoiceAppsQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findInvoiceApplications({ ...parsed.data, userId: request.userId! })
      return reply.send(success(result))
    },
  )

  // POST /invoices/applications - 创建发票申请
  server.post(
    '/invoices/applications',
    {
      schema: {
        summary: '创建发票申请',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: createdResponse,
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = createInvoiceAppSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const application = await createInvoiceApplication({
        userId: request.userId!,
        ...parsed.data,
      })
      return reply.status(201).send(success({ application }))
    },
  )

  // PUT /invoices/applications/:id - 更新发票申请
  server.put(
    '/invoices/applications/:id',
    {
      schema: {
        summary: '更新发票申请',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = updateInvoiceAppSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findInvoiceApplicationById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '发票申请不存在'))
      if (existing.userId !== request.userId) return reply.status(403).send(error(403, '无权操作'))
      const application = await updateInvoiceApplication(parsed.data.id, body.data)
      return reply.send(success({ application }))
    },
  )

  // DELETE /invoices/applications/:id - 删除发票申请
  server.delete(
    '/invoices/applications/:id',
    { schema: { summary: '删除发票申请', tags: ['order'], response: okResponse } },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findInvoiceApplicationById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '发票申请不存在'))
      if (existing.userId !== request.userId) return reply.status(403).send(error(403, '无权操作'))
      const removed = await deleteInvoiceApplication(parsed.data.id)
      return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
    },
  )
}

// =============================================================================
// 管理员路由（前缀 /api/admin）
// =============================================================================

export const adminOrderRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // GET /admin/orders - 订单列表
  server.get(
    '/orders',
    {
      schema: {
        summary: '订单列表',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
            orderType: { type: 'string' },
            userId: { type: 'string' },
            orderNo: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listOrdersQuery
        .extend({ userId: z.transform(emptyToUndefined).pipe(z.uuid().optional()) })
        .safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findOrders(parsed.data)
      const userIds = [...new Set(result.list.map((o) => o.userId))]
      const userMap = new Map<string, { nickname: string | null; avatar: string | null }>()
      if (userIds.length > 0) {
        const userRows = await dbRead
          .select({ id: users.id, nickname: users.nickname, avatar: users.avatar })
          .from(users)
          .where(inArray(users.id, userIds))
        for (const u of userRows) userMap.set(u.id, { nickname: u.nickname, avatar: u.avatar })
      }
      const list = result.list.map((o) => ({
        ...o,
        author: userMap.get(o.userId)?.nickname ?? null,
        authorAvatar: userMap.get(o.userId)?.avatar ?? null,
      }))
      return reply.send(success({ ...result, list }))
    },
  )

  // POST /admin/orders - 手工创建订单(G-962 批7 补后端,写 zhs_order)
  server.post(
    '/orders',
    {
      schema: {
        summary: '手工创建订单',
        tags: ['order'],
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = createZhsOrderBody.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const [order] = await db
        .insert(zhsOrder)
        .values({
          userId: parsed.data.userId,
          outTradeNo: parsed.data.outTradeNo,
          openId: parsed.data.openId || null,
          amount: parsed.data.amount,
          productId: parsed.data.productId || null,
          refundReason: parsed.data.refundReason || null,
        })
        .returning()
      return reply.send(success({ order }))
    },
  )

  // GET /admin/orders/stats — 订单统计聚合
  server.get(
    '/orders/stats',
    { schema: { summary: '订单统计聚合', tags: ['order'], response: okResponse } },
    async (_request, reply) => {
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400_000)
      const [statusRows, revenueRow, refundRow, dailyRows, top5] = await Promise.all([
        dbRead
          .select({ status: ordersTable.status, count: sql<number>`count(*)::int` })
          .from(ordersTable)
          .groupBy(ordersTable.status),
        dbRead
          .select({ total: sql<string>`coalesce(sum(${ordersTable.amount}), 0)::text` })
          .from(ordersTable)
          .where(eq(ordersTable.status, 'paid')),
        dbRead
          .select({ total: sql<string>`coalesce(sum(${eduRefunds.refundAmount}), 0)` })
          .from(eduRefunds)
          .where(eq(eduRefunds.status, 'completed')),
        dbRead
          .select({
            date: sql<string>`to_char(${ordersTable.createdAt}, 'YYYY-MM-DD')`,
            count: sql<number>`count(*)::int`,
            revenue: sql<string>`coalesce(sum(${ordersTable.amount}), 0)::text`,
          })
          .from(ordersTable)
          .where(gte(ordersTable.createdAt, sevenDaysAgo))
          .groupBy(sql`to_char(${ordersTable.createdAt}, 'YYYY-MM-DD')`)
          .orderBy(sql`to_char(${ordersTable.createdAt}, 'YYYY-MM-DD')`),
        dbRead
          .select({
            id: ordersTable.id,
            orderNo: ordersTable.orderNo,
            targetTitle: ordersTable.targetTitle,
            amount: ordersTable.amount,
            status: ordersTable.status,
          })
          .from(ordersTable)
          .orderBy(desc(ordersTable.amount))
          .limit(5),
      ])

      const byStatus: Record<string, number> = {}
      let totalCount = 0
      for (const r of statusRows) {
        byStatus[r.status] = r.count
        totalCount += r.count
      }

      return reply.send(
        success({
          totalCount,
          paidCount: byStatus['paid'] ?? 0,
          pendingCount: byStatus['pending'] ?? 0,
          cancelledCount: byStatus['cancelled'] ?? 0,
          refundedCount: byStatus['refunded'] ?? 0,
          byStatus,
          totalRevenue: revenueRow[0]?.total ?? '0',
          totalRefundAmount: refundRow[0]?.total ?? '0',
          daily: dailyRows,
          top5,
        }),
      )
    },
  )

  // POST /admin/orders/batch-cancel — 批量取消(仅 pending 可取消)
  server.post(
    '/orders/batch-cancel',
    {
      schema: {
        summary: '批量取消订单',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const body = batchCancelSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const { ids } = body.data
      // F-66(P2):判态与写入必须在**主库同一事务**内完成。
      // 旧实现先 dbRead(读副本)预读筛 pending,再 `UPDATE ... WHERE id IN (cancellableIds)`
      // 且不带 status 谓词:预读与写之间支付回调把订单改成 paid,仍会被改写成 cancelled;
      // 两表 UPDATE 也不在同一事务,第二张表失败会留下"只有 edu_orders 被取消"的半截状态。
      // 现改为:预读走主库事务(仅用于给出 skipped 原因),写入一律条件更新(status='pending'),
      // 命中集以 RETURNING 为准;两表写同事务,第二张表失败 ⇒ 第一张表一起回滚。
      const skipped: Array<{ id: string; reason: string }> = []
      const confirmedIds = await db.transaction(async (tx): Promise<string[]> => {
        const fetched = await tx
          .select({ id: eduOrders.id, status: eduOrders.status })
          .from(eduOrders)
          .where(inArray(eduOrders.id, ids))
        const foundMap = new Map(fetched.map((o) => [o.id, o]))
        const cancellableIds: string[] = []
        for (const id of ids) {
          const o = foundMap.get(id)
          if (!o) {
            skipped.push({ id, reason: '订单不存在' })
            continue
          }
          if (o.status !== 'pending') {
            skipped.push({ id, reason: `状态 ${o.status} 不可取消` })
            continue
          }
          cancellableIds.push(id)
        }
        if (cancellableIds.length === 0) return []
        // 守门 134 计数诚实性(格 1):cancelled 必须由两表 `.returning({id})` 回库确认且**双侧都命中**
        // 的集合派生,不得取循环拼出的 cancellableIds.length(请求侧自算 = "改了 0 行"与"改成功"同形)。
        // 计数与 missedIds 走唯一出口 utils/batch-outcome.ts,不在端内复算。
        // 条件更新必须带 status='pending':预读命中的行在本次 UPDATE 执行前可能已被支付回调改态。
        const eduReturned = await tx
          .update(eduOrders)
          .set({ status: 'cancelled', cancelTime: new Date(), updatedAt: new Date() })
          .where(and(inArray(eduOrders.id, cancellableIds), eq(eduOrders.status, 'pending')))
          .returning({ id: eduOrders.id })
        const eduConfirmedIds = eduReturned.map((r) => r.id)
        if (eduConfirmedIds.length === 0) return []
        // Phase 3: 同步批量取消到统一 orders 表(仅处理上一张表真正改成功的 id);
        // 本句失败会抛出,由 db.transaction 回滚上面的 edu_orders 更新。
        const unifiedReturned = await tx
          .update(ordersTable)
          .set({ status: 'cancelled', cancelTime: new Date(), updatedAt: new Date() })
          .where(and(inArray(ordersTable.id, eduConfirmedIds), eq(ordersTable.status, 'pending')))
          .returning({ id: ordersTable.id })
        const unifiedSet = new Set(unifiedReturned.map((r) => r.id))
        return eduConfirmedIds.filter((id) => unifiedSet.has(id))
      })
      const outcome = batchWriteOutcome(ids, confirmedIds)
      await logAction({
        userId: request.userId,
        action: 'order.batch_cancel',
        resourceType: 'order',
        details: {
          requested: ids.length,
          cancelled: outcome.affected,
          missed: outcome.missedIds.length,
          skipped,
        },
      })
      return reply.send(
        success({ cancelled: outcome.affected, skipped, missedIds: outcome.missedIds }),
      )
    },
  )

  // POST /admin/orders/complete-saga - M-9 Saga 编排订单完成（支付确认+积分+Outbox）
  server.post(
    '/orders/complete-saga',
    {
      schema: {
        summary: 'Saga 编排订单完成',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const parsed = completeOrderSagaSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await completeOrderWithSaga(parsed.data.orderNo, parsed.data.tradeNo, server)
      if (!result.success) {
        return reply.status(400).send(error(400, result.reason ?? '订单完成失败'))
      }
      return reply.send(success({ order: result.order, saga: result.saga }))
    },
  )

  // GET /admin/payments - 支付记录列表
  server.get(
    '/payments',
    {
      schema: {
        summary: '支付记录列表',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
            userId: { type: 'string' },
            orderId: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listPaymentsQuery
        .extend({ userId: z.transform(emptyToUndefined).pipe(z.uuid().optional()) })
        .safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findPayments(parsed.data)
      return reply.send(success(result))
    },
  )

  // GET /admin/refunds - 退款列表
  server.get(
    '/refunds',
    {
      schema: {
        summary: '退款列表',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
            userId: { type: 'string' },
            orderId: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listRefundsQuery
        .extend({ userId: z.transform(emptyToUndefined).pipe(z.uuid().optional()) })
        .safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findRefunds(parsed.data)
      return reply.send(success(result))
    },
  )

  // PUT /admin/refunds/:id/process - 审核退款
  server.put(
    '/refunds/:id/process',
    {
      schema: {
        summary: '审核退款',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = processRefundSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findRefundById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '退款记录不存在'))
      // P0 状态机校验(2026-08-02):仅 pending/approved/rejected 状态可被审核,
      // 已 completed 的退款不可逆(资金已退还),禁止再改状态。底层 processRefund 已有
      // 条件 UPDATE,这里提前校验给出明确错误信息,避免 admin 看到 0 行影响却以为成功。
      if (!['pending', 'approved', 'rejected'].includes(existing.status)) {
        return reply.status(400).send(error(400, `当前退款状态(${existing.status})不允许审核`))
      }
      const refund = await processRefund(parsed.data.id, body.data.status, body.data.processMessage)
      if (!refund) {
        return reply.status(400).send(error(400, '退款状态不允许审核(可能已被并发处理)'))
      }
      return reply.send(success({ refund }))
    },
  )

  // PUT /admin/refunds/:id/handle - 处理退款
  server.put(
    '/refunds/:id/handle',
    {
      schema: {
        summary: '处理退款',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = handleRefundSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findRefundById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '退款记录不存在'))
      // P0 状态机校验(2026-08-02):仅 approved/processing/failed 状态可被处理,
      // pending(未审核)不能直接处理(必须先审核),rejected(已拒绝)不可逆,
      // completed(已完成,资金已退还)不可逆。底层 handleRefund 已有条件 UPDATE,
      // 这里提前校验给出明确错误信息。
      if (!['approved', 'processing', 'failed'].includes(existing.status)) {
        return reply.status(400).send(error(400, `当前退款状态(${existing.status})不允许处理`))
      }
      // 2026-12-09 P0:退款完成必须先走退款副作用(权益/点数/佣金/赠点回收 + 订单置 refunded),
      // 原实现只把状态改成 refunded —— 钱退了,会员权益/算力包点数/佣金还留在账上。
      if (body.data.status === 'completed' && existing.orderNo) {
        const result = await refundOrder(existing.orderNo)
        if (!result.success && result.reason !== '订单状态(refunded)不可退款') {
          throw new Error(`退款副作用执行失败: ${result.reason ?? 'unknown'}`)
        }
      }
      const refund = await handleRefund(parsed.data.id, body.data.status, body.data.handleMessage)
      if (!refund) {
        return reply.status(400).send(error(400, '退款状态不允许处理(可能已被并发处理)'))
      }
      return reply.send(success({ refund }))
    },
  )

  // GET /admin/invoices/applications - 发票申请列表
  server.get(
    '/invoices/applications',
    {
      schema: {
        summary: '发票申请列表',
        tags: ['order'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            status: { type: 'string' },
            userId: { type: 'string' },
          },
        },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = listInvoiceAppsQuery
        .extend({ userId: z.transform(emptyToUndefined).pipe(z.uuid().optional()) })
        .safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const result = await findInvoiceApplications(parsed.data)
      return reply.send(success(result))
    },
  )

  // PUT /admin/invoices/applications/:id/status - 变更发票申请状态
  server.put(
    '/invoices/applications/:id/status',
    {
      schema: {
        summary: '变更发票申请状态',
        tags: ['order'],
        body: { type: 'object', additionalProperties: true },
        response: okResponse,
      },
    },
    async (request, reply) => {
      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const body = invoiceAppStatusSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const existing = await findInvoiceApplicationById(parsed.data.id)
      if (!existing) return reply.status(404).send(error(404, '发票申请不存在'))
      // P2 状态机校验(2026-08-02):发票申请状态流转图:
      //   pending → approved/rejected/canceled
      //   approved → invoicing/canceled
      //   invoicing → invoiced/canceled
      //   invoiced/rejected/canceled 为终态,不可再变更
      // 原实现无状态校验,可从任意状态流转到任意状态(如 invoiced → pending 回退),
      // 导致已开具发票的申请被错误重置,财务对账混乱。
      const allowedTransitions: Record<string, ReadonlyArray<string>> = {
        pending: ['approved', 'rejected', 'canceled'],
        approved: ['invoicing', 'canceled'],
        invoicing: ['invoiced', 'canceled'],
        invoiced: [],
        rejected: [],
        canceled: [],
      }
      const allowed = allowedTransitions[existing.status] ?? []
      if (!allowed.includes(body.data.status)) {
        return reply
          .status(400)
          .send(error(400, `当前状态(${existing.status})不允许变更为 ${body.data.status}`))
      }
      const application = await updateInvoiceApplication(parsed.data.id, {
        status: body.data.status,
      })
      return reply.send(success({ application }))
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
