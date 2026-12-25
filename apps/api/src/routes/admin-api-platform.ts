// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, desc, sql, count } from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { developerApiKeys, plans, orders, commissionFlows, auditLogs } from '@ihui/database'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { isValidApiKeyPermission } from '@ihui/types'
import { generateApiKey, hashSecret } from '../utils/api-key-hash.js'
import { notInternalUserSql } from '../services/external-business-scope.js'

// =============================================================================
// Zod schemas
// =============================================================================

const permissionsSchema = z
  .array(z.string())
  .refine((arr) => arr.every(isValidApiKeyPermission), '包含非法权限点')

/**
 * 套餐有效期(天),SDB-03:0 = 不过期(永久),与「不传」严格区分——
 * 不传时保持 optional 透传,由 plans.validity_days 的 DB 默认 30 天兜底,
 * 这里绝不能加 .default(30),否则会把显式 0 吞成 30 天。
 */
const validityDaysSchema = z.number().int().min(0).max(3650).optional()

const createAppSchema = z.object({
  name: z.string().min(1).max(100),
  userId: z.uuid(),
  permissions: permissionsSchema.default([]),
  rateLimit: z.number().int().min(1).max(10000).default(60),
})

const updateAppSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  permissions: permissionsSchema.optional(),
  rateLimit: z.number().int().min(1).max(10000).optional(),
  status: z.enum(['active', 'revoked']).optional(),
})

const createPackageSchema = z.object({
  name: z.string().min(1).max(64),
  description: z.string().max(500).optional(),
  price: z.number().int().min(0),
  interval: z.enum(['month', 'year']),
  features: z.array(z.string()).max(100).default([]),
  sortOrder: z.number().int().default(0),
  // 结构化商品字段(2026-10-09):API 订阅套餐必填面(窗口限额/白名单/原价/有效期)
  billingPeriod: z.enum(['day', 'week', 'month', 'year']).optional(),
  validityDays: validityDaysSchema,
  originalPrice: z.number().int().min(0).optional(),
  dailyTokenLimit: z.number().int().min(-1).optional(),
  weeklyTokenLimit: z.number().int().min(-1).optional(),
  monthlyTokenLimit: z.number().int().min(-1).optional(),
  modelWhitelist: z.array(z.string().max(128)).max(128).optional(),
  isForSale: z.boolean().optional(),
  isActive: z.boolean().optional(),
})

const updatePackageSchema = z.object({
  name: z.string().min(1).max(64).optional(),
  description: z.string().max(500).optional(),
  price: z.number().int().min(0).optional(),
  interval: z.enum(['month', 'year']).optional(),
  features: z.array(z.string()).max(100).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  billingPeriod: z.enum(['day', 'week', 'month', 'year']).optional(),
  validityDays: validityDaysSchema,
  originalPrice: z.number().int().min(0).optional(),
  dailyTokenLimit: z.number().int().min(-1).optional(),
  weeklyTokenLimit: z.number().int().min(-1).optional(),
  monthlyTokenLimit: z.number().int().min(-1).optional(),
  modelWhitelist: z.array(z.string().max(128)).max(128).optional(),
  isForSale: z.boolean().optional(),
})

const billingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const usageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

// =============================================================================
// 路由
// =============================================================================

export const adminApiPlatformRoutes: FastifyPluginAsync = async (server) => {
  // admin 创建 API 平台应用后返回明文 secret,需跳过响应脱敏
  // 防止 response-sanitizer 把 secret 字段误伤为 '***'
  server.addHook('onRequest', async (request) => {
    request.skipResponseSanitization = true
  })

  server.addHook('preHandler', requireAdmin)

  // ===== 应用管理（developerApiKeys）=====

  server.get('/api-platform/apps', async (_request, reply) => {
    const list = await dbRead
      .select({
        id: developerApiKeys.id,
        name: developerApiKeys.name,
        userId: developerApiKeys.userId,
        key: developerApiKeys.key,
        permissions: developerApiKeys.permissions,
        status: developerApiKeys.status,
        rateLimit: developerApiKeys.rateLimit,
        lastUsedAt: developerApiKeys.lastUsedAt,
        createdAt: developerApiKeys.createdAt,
      })
      .from(developerApiKeys)
      .orderBy(desc(developerApiKeys.createdAt))
    return reply.send(success({ list }))
  })

  server.get('/api-platform/apps/:id', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const [row] = await dbRead
      .select({
        id: developerApiKeys.id,
        name: developerApiKeys.name,
        userId: developerApiKeys.userId,
        key: developerApiKeys.key,
        permissions: developerApiKeys.permissions,
        status: developerApiKeys.status,
        rateLimit: developerApiKeys.rateLimit,
        lastUsedAt: developerApiKeys.lastUsedAt,
        createdAt: developerApiKeys.createdAt,
      })
      .from(developerApiKeys)
      .where(eq(developerApiKeys.id, id))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '应用不存在'))
    return reply.send(success(row))
  })

  server.post('/api-platform/apps', async (request, reply) => {
    const parsed = createAppSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { name, userId, permissions, rateLimit } = parsed.data
    // 2026-07-22 安全加固:secret 用 sha256 哈希存储,明文仅此一次返回给调用方
    const { key, secret } = generateApiKey()
    const [created] = await db
      .insert(developerApiKeys)
      .values({ name, userId, key, secret: hashSecret(secret), permissions, rateLimit })
      .returning()
    // 返回明文 secret 供 Admin 一次性查看(skipResponseSanitization 已在 onRequest hook 全局设置)
    return reply.send(success({ ...created, secret }))
  })

  server.patch('/api-platform/apps/:id', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const parsed = updateAppSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [updated] = await db
      .update(developerApiKeys)
      .set(parsed.data)
      .where(eq(developerApiKeys.id, id))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '应用不存在'))
    return reply.send(success(updated))
  })

  // PATCH /api-platform/apps/:id/status — 状态切换（前端传 0|1，转换为 active|revoked）
  server.patch('/api-platform/apps/:id/status', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const b = z.object({ status: z.number().int() }).safeParse(request.body)
    if (!b.success) return reply.status(400).send(error(400, '参数错误'))
    const statusStr = b.data.status === 1 ? 'active' : 'revoked'
    const [updated] = await db
      .update(developerApiKeys)
      .set({ status: statusStr, updatedAt: new Date() })
      .where(eq(developerApiKeys.id, id))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '应用不存在'))
    return reply.send(success(updated))
  })

  server.delete('/api-platform/apps/:id', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const [deleted] = await db
      .delete(developerApiKeys)
      .where(eq(developerApiKeys.id, id))
      .returning()
    if (!deleted) return reply.status(404).send(error(404, '应用不存在'))
    return reply.send(success({ deleted: Boolean(deleted) }))
  })

  // ===== 套餐管理（plans）=====

  server.get('/api-platform/packages', async (_request, reply) => {
    const list = await dbRead.select().from(plans).orderBy(plans.sortOrder)
    return reply.send(success({ list }))
  })

  server.get('/api-platform/packages/:id', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const [row] = await dbRead.select().from(plans).where(eq(plans.id, id)).limit(1)
    if (!row) return reply.status(404).send(error(404, '套餐不存在'))
    return reply.send(success(row))
  })

  server.post('/api-platform/packages', async (request, reply) => {
    const parsed = createPackageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [created] = await db.insert(plans).values(parsed.data).returning()
    return reply.send(success(created))
  })

  server.patch('/api-platform/packages/:id', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const parsed = updatePackageSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [updated] = await db.update(plans).set(parsed.data).where(eq(plans.id, id)).returning()
    if (!updated) return reply.status(404).send(error(404, '套餐不存在'))
    return reply.send(success(updated))
  })

  server.delete('/api-platform/packages/:id', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const [deleted] = await db.delete(plans).where(eq(plans.id, id)).returning()
    if (!deleted) return reply.status(404).send(error(404, '套餐不存在'))
    return reply.send(success({ deleted: Boolean(deleted) }))
  })

  // ===== 计费管理 =====

  server.get('/api-platform/billing/summary', async (_request, reply) => {
    const [orderCount] = await dbRead
      .select({ total: count() })
      .from(orders)
      .where(notInternalUserSql(orders.userId))
    const [revenueRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${orders.amount}), 0)` })
      .from(orders)
      .where(sql`${orders.status} = 'paid' and ${notInternalUserSql(orders.userId)}`)
    const [commissionRow] = await dbRead
      .select({ total: sql<number>`coalesce(sum(${commissionFlows.amount}), 0)` })
      .from(commissionFlows)
      .where(
        sql`${notInternalUserSql(commissionFlows.invitedUserId)} and ${notInternalUserSql(commissionFlows.beneficiaryId)}`,
      )
    return reply.send(
      success({
        totalOrders: orderCount?.total ?? 0,
        totalRevenue: Number(revenueRow?.total ?? 0),
        totalCommission: Number(commissionRow?.total ?? 0),
      }),
    )
  })

  server.get('/api-platform/billing', async (request, reply) => {
    const parsed = billingQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const offset = (page - 1) * pageSize
    const list = await dbRead
      .select()
      .from(orders)
      .where(notInternalUserSql(orders.userId))
      .orderBy(desc(orders.createdAt))
      .limit(pageSize)
      .offset(offset)
    return reply.send(success({ list, page, pageSize }))
  })

  // ===== 用量管理 =====

  server.get('/api-platform/usage/summary', async (_request, reply) => {
    const [totalRow] = await dbRead.select({ total: count() }).from(auditLogs)
    const [todayRow] = await dbRead
      .select({ total: count() })
      .from(auditLogs)
      .where(sql`${auditLogs.createdAt} > now() - interval '1 day'`)
    return reply.send(
      success({
        totalCalls: totalRow?.total ?? 0,
        todayCalls: todayRow?.total ?? 0,
      }),
    )
  })

  server.get('/api-platform/usage', async (request, reply) => {
    const parsed = usageQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const offset = (page - 1) * pageSize
    const list = await dbRead
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(pageSize)
      .offset(offset)
    return reply.send(success({ list, page, pageSize }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
