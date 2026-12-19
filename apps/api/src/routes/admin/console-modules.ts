// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin 运营控制台模块 CRUD(2026-09-17 立,4-4-12)。
 *
 * 端点清单(requireAdmin,均由 registerCrud 生成 GET list/GET :id/POST/PUT :id/DELETE :id/DELETE batch):
 * 1. /promotions/lottery    — 抽奖活动管理(lotteries 表)
 * 2. /points/mall           — 积分商城商品管理(points_mall_products 表)
 * 3. /promotions/rules      — 促销规则管理(promotion_rules 表)
 * 4. /billing/tax           — 税率规则管理(billing_tax_rates 表)
 *
 * 消费关系:web 管理端 admin/lottery|points-mall|promotion-rule|tax 四个列表页,
 * 列表分页/搜索走 paginationSchema 的 search 参数(前端 qs.set('search', ...) 已对齐)。
 * prizes 为 JSONB(管理端配置展示;真实抽奖引擎上线时再拆 prizes 表,避免过早建模)。
 */
import type { FastifyPluginAsync } from 'fastify'
import { and, desc, eq, ilike, or, sql } from 'drizzle-orm'
import {
  lotteries,
  pointsMallOrders,
  pointsMallProducts,
  promotionRules,
  billingTaxRates,
  users,
} from '@ihui/database'
import { registerCrud, fields } from './_shared.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { db } from '../../db/index.js'
import { earnPoints } from '../../services/points-service.js'
import { logAction } from '../../services/audit-service.js'
import { success, error } from '../../utils/response.js'

export const consoleModulesRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // 1. 抽奖活动
  registerCrud(server, '/promotions/lottery', lotteries, {
    searchField: lotteries.name,
    map: fields({
      name: 'string',
      cover: 'string',
      costPoints: 'number',
      freeQuota: 'number',
      prizes: 'json',
      participants: 'number',
      winners: 'number',
      status: 'string',
      startTime: 'date',
      endTime: 'date',
    }),
  })

  // 2. 积分商城商品
  registerCrud(server, '/points/mall', pointsMallProducts, {
    searchField: pointsMallProducts.name,
    map: fields({
      name: 'string',
      cover: 'string',
      category: 'string',
      pointsCost: 'number',
      stock: 'number',
      sold: 'number',
      limitPerUser: 'number',
      status: 'string',
      startTime: 'date',
      endTime: 'date',
    }),
  })

  // 3. 促销规则
  registerCrud(server, '/promotions/rules', promotionRules, {
    searchField: promotionRules.name,
    map: fields({
      name: 'string',
      type: 'string',
      threshold: 'number',
      discount: 'number',
      discountType: 'string',
      scope: 'string',
      scopeRef: 'string',
      priority: 'number',
      status: 'string',
      startTime: 'date',
      endTime: 'date',
    }),
  })

  // 4. 税率规则
  registerCrud(server, '/billing/tax', billingTaxRates, {
    searchField: billingTaxRates.name,
    map: fields({
      name: 'string',
      category: 'string',
      rate: 'number',
      threshold: 'number',
      description: 'string',
      status: 'string',
      effectiveAt: 'date',
    }),
  })

  // 2.1 智汇值商城兑换订单履约（2026-12-19 补：用户兑换后后台可查看、发货/完成、取消并退回智汇值）
  server.get('/points/mall/orders', async (request, reply) => {
    const q = (request.query ?? {}) as Record<string, string | undefined>
    const page = Math.max(1, Number(q.page) || 1)
    const pageSize = Math.min(100, Math.max(1, Number(q.pageSize) || 20))
    const status = (q.status || '').trim()
    const search = (q.search || '').trim()
    const conds = []
    if (status && status !== 'all') conds.push(eq(pointsMallOrders.status, status))
    if (search) {
      conds.push(
        or(
          sql`${pointsMallOrders.id}::text ilike ${`%${search}%`}`,
          ilike(pointsMallProducts.name, `%${search}%`),
          ilike(users.email, `%${search}%`),
          ilike(users.nickname, `%${search}%`),
          ilike(users.phone, `%${search}%`),
        )!,
      )
    }
    const where = conds.length > 0 ? and(...conds) : undefined
    const [rows, totalRow] = await Promise.all([
      db
        .select({
          id: pointsMallOrders.id,
          userId: pointsMallOrders.userId,
          productName: pointsMallProducts.name,
          productCategory: pointsMallProducts.category,
          pointsCost: pointsMallOrders.pointsCost,
          status: pointsMallOrders.status,
          fulfillmentNote: pointsMallOrders.fulfillmentNote,
          fulfilledAt: pointsMallOrders.fulfilledAt,
          cancelledAt: pointsMallOrders.cancelledAt,
          cancelReason: pointsMallOrders.cancelReason,
          createdAt: pointsMallOrders.createdAt,
          email: users.email,
          phone: users.phone,
          nickname: users.nickname,
        })
        .from(pointsMallOrders)
        .leftJoin(pointsMallProducts, eq(pointsMallProducts.id, pointsMallOrders.productId))
        .leftJoin(users, eq(users.id, pointsMallOrders.userId))
        .where(where)
        .orderBy(desc(pointsMallOrders.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(pointsMallOrders)
        .leftJoin(pointsMallProducts, eq(pointsMallProducts.id, pointsMallOrders.productId))
        .leftJoin(users, eq(users.id, pointsMallOrders.userId))
        .where(where),
    ])
    const list = rows.map((r) => ({
      ...r,
      userLabel: r.nickname || r.email || r.phone || r.userId,
    }))
    return reply.send(success({ list, total: Number(totalRow[0]?.total ?? 0), page, pageSize }))
  })

  server.post('/points/mall/orders/:id/fulfill', async (request, reply) => {
    const params = request.params as { id?: string }
    const body = (request.body ?? {}) as { note?: string }
    const id = (params.id || '').trim()
    const note = (body.note || '').trim().slice(0, 500)
    try {
      const updated = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(pointsMallOrders)
          .where(eq(pointsMallOrders.id, id))
          .for('update')
          .limit(1)
        if (!order) throw Object.assign(new Error('兑换订单不存在'), { statusCode: 404 })
        if (order.status !== 'pending') {
          throw Object.assign(new Error('只有待履约订单可以标记完成'), { statusCode: 409 })
        }
        const [row] = await tx
          .update(pointsMallOrders)
          .set({
            status: 'completed',
            fulfillmentNote: note || null,
            fulfilledBy: request.userId!,
            fulfilledAt: new Date(),
          })
          .where(eq(pointsMallOrders.id, id))
          .returning()
        return row!
      })
      await logAction({
        userId: request.userId!,
        action: 'points_mall.order_fulfill',
        resourceType: 'points_mall_order',
        resourceId: id,
        details: { note },
      })
      return reply.send(success(updated))
    } catch (e) {
      const status = Number((e as { statusCode?: number }).statusCode) || 500
      if (status < 500) return reply.status(status).send(error(status, (e as Error).message))
      request.log.error({ err: e }, '[points-mall] fulfill order failed')
      return reply.status(500).send(error(500, '订单履约失败，请稍后重试'))
    }
  })

  server.post('/points/mall/orders/:id/cancel', async (request, reply) => {
    const params = request.params as { id?: string }
    const body = (request.body ?? {}) as { reason?: string }
    const id = (params.id || '').trim()
    const reason = (body.reason || '').trim().slice(0, 255) || '管理员取消兑换'
    try {
      const updated = await db.transaction(async (tx) => {
        const [order] = await tx
          .select()
          .from(pointsMallOrders)
          .where(eq(pointsMallOrders.id, id))
          .for('update')
          .limit(1)
        if (!order) throw Object.assign(new Error('兑换订单不存在'), { statusCode: 404 })
        if (order.status !== 'pending') {
          throw Object.assign(new Error('只有待履约订单可以取消并退回智汇值'), { statusCode: 409 })
        }
        const [row] = await tx
          .update(pointsMallOrders)
          .set({ status: 'cancelled', cancelledAt: new Date(), cancelReason: reason })
          .where(eq(pointsMallOrders.id, id))
          .returning()
        await tx
          .update(pointsMallProducts)
          .set({
            stock: sql`${pointsMallProducts.stock} + 1`,
            sold: sql`greatest(${pointsMallProducts.sold} - 1, 0)`,
            updatedAt: new Date(),
          })
          .where(eq(pointsMallProducts.id, order.productId))
        await earnPoints(
          order.userId,
          order.pointsCost,
          'mall-refund',
          `智汇值商城兑换取消退回：${id}`,
          `mall-refund:${id}`,
          tx,
        )
        return row!
      })
      await logAction({
        userId: request.userId!,
        action: 'points_mall.order_cancel',
        resourceType: 'points_mall_order',
        resourceId: id,
        details: { reason },
      })
      return reply.send(success(updated))
    } catch (e) {
      const status = Number((e as { statusCode?: number }).statusCode) || 500
      if (status < 500) return reply.status(status).send(error(status, (e as Error).message))
      request.log.error({ err: e }, '[points-mall] cancel order failed')
      return reply.status(500).send(error(500, '取消兑换失败，请稍后重试'))
    }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
