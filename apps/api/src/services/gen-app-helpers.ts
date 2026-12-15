// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { and, eq, isNull, sql } from 'drizzle-orm'
import type { FastifyRequest } from 'fastify'
import {
  genAppCollections,
  genAppNotifications,
  genAppPermissions,
  genApps,
  type Database,
  type GenAppRecord,
} from '@ihui/database'
import { genAppSpecSchema, type GenAppCollection, type GenAppSpec } from '@ihui/shared/gen-app'
import { dispatchGenAppExternalNotifications } from './gen-app-notify-dispatch.js'
import { logger } from '../utils/logger.js'

export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]

export function tenantOf(request: FastifyRequest): string | null {
  return request.tenantId ?? null
}

/**
 * gen-app 路由统一主体来源。身份已由插件级 preHandler(checkAuthOrInternalService)
 * 校验并注入 request.userId;这里只读注入值,不再接收客户端可伪造的身份字段。
 * 既支持浏览器 JWT,也支持 ai-service 的短期内部票(create_gen_app 工具)。
 */
export function currentUser(request: FastifyRequest): { userId: string } {
  const userId = request.userId
  if (!userId) {
    const err = new Error('Authentication required') as Error & { statusCode: number }
    err.statusCode = 401
    throw err
  }
  return { userId }
}

export async function findOwnerApp(tx: Tx, appId: string, tenantId: string, userId: string) {
  const [app] = await tx
    .select()
    .from(genApps)
    .where(
      and(
        eq(genApps.id, appId),
        eq(genApps.tenantId, tenantId),
        eq(genApps.ownerId, userId),
        isNull(genApps.deletedAt),
      ),
    )
    .limit(1)
  return app ?? null
}

export async function findReadableApp(tx: Tx, appId: string, tenantId: string, userId: string) {
  const [app] = await tx
    .select()
    .from(genApps)
    .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId), isNull(genApps.deletedAt)))
    .limit(1)
  if (!app) return null
  if (app.ownerId === userId) return app
  const [permission] = await tx
    .select({ role: genAppPermissions.role })
    .from(genAppPermissions)
    .where(and(eq(genAppPermissions.appId, appId), eq(genAppPermissions.userId, userId)))
    .limit(1)
  return permission ? app : null
}

export async function roleForUser(
  tx: Tx,
  app: { id: string; ownerId: string },
  userId: string,
): Promise<'owner' | 'data_manager' | 'visitor'> {
  if (app.ownerId === userId) return 'owner'
  const [permission] = await tx
    .select({ role: genAppPermissions.role })
    .from(genAppPermissions)
    .where(and(eq(genAppPermissions.appId, app.id), eq(genAppPermissions.userId, userId)))
    .limit(1)
  return permission?.role === 'data_manager' ? 'data_manager' : 'visitor'
}

export function specOf(app: { spec: unknown }): GenAppSpec {
  return genAppSpecSchema.parse(app.spec)
}

export function collectionOf(spec: GenAppSpec, collectionKey: string): GenAppCollection | null {
  return spec.collections.find((collection) => collection.key === collectionKey) ?? null
}

export function normalizePhone(input: unknown): string | null {
  if (typeof input !== 'string') return null
  const digits = input.replace(/\D/g, '')
  return /^1[3-9]\d{9}$/.test(digits) ? digits : null
}

export function pickPhone(
  collection: GenAppCollection,
  data: Record<string, unknown>,
): string | null {
  for (const field of collection.fields) {
    if (field.type === 'phone') {
      const normalized = normalizePhone(data[field.key])
      if (normalized) return normalized
    }
  }
  return null
}

export function validateRecordData(
  collection: GenAppCollection,
  raw: Record<string, unknown>,
  options: { partial?: boolean } = {},
): Record<string, unknown> {
  const values: Record<string, unknown> = {}
  for (const field of collection.fields) {
    const present = Object.prototype.hasOwnProperty.call(raw, field.key)
    if (options.partial && !present) continue
    const value = raw[field.key]
    const empty =
      value === '' ||
      value === null ||
      value === undefined ||
      (Array.isArray(value) && value.length === 0)
    if (field.required && empty) throw new Error(`请填写${field.name}`)
    if (empty) {
      values[field.key] = field.type === 'boolean' || field.type === 'checkbox' ? false : ''
      continue
    }
    if (field.type === 'phone') {
      const phone = normalizePhone(value)
      if (!phone) throw new Error(`${field.name}格式不正确`)
      values[field.key] = phone
      continue
    }
    if (field.type === 'email') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value)))
        throw new Error(`${field.name}格式不正确`)
    }
    if (field.type === 'number' || field.type === 'integer') {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error(`${field.name}必须是数字`)
      if (field.type === 'integer' && !Number.isInteger(number))
        throw new Error(`${field.name}必须是整数`)
      values[field.key] = number
      continue
    }
    if (field.type === 'boolean' || field.type === 'checkbox') {
      values[field.key] = Boolean(value)
      continue
    }
    if (field.type === 'multi_select') {
      values[field.key] = Array.isArray(value) ? value.map(String) : [String(value)]
      continue
    }
    if (field.type === 'json') {
      values[field.key] = typeof value === 'string' ? JSON.parse(value) : value
      continue
    }
    values[field.key] = typeof value === 'string' ? value.slice(0, 5000) : value
  }
  return values
}

export async function notifyUsers(
  tx: Tx,
  input: {
    tenantId: string
    appId: string
    userIds: Array<string | null | undefined>
    type: string
    title: string
    body: string
    resourceId?: string
  },
) {
  const userIds = input.userIds
    .filter((userId): userId is string => Boolean(userId))
    .filter((userId, index, list) => list.indexOf(userId) === index)
  const rows = userIds.map((userId) => ({
    tenantId: input.tenantId,
    appId: input.appId,
    userId,
    type: input.type,
    title: input.title.slice(0, 200),
    body: input.body.slice(0, 2000),
    resourceId: input.resourceId,
  }))
  if (rows.length > 0) {
    await tx.insert(genAppNotifications).values(rows)
    // 外部渠道异步投递：不等待、不回滚事务；失败只记日志（站内通知已落库）。
    void dispatchGenAppExternalNotifications({
      tenantId: input.tenantId,
      appId: input.appId,
      userIds,
      type: input.type,
      title: input.title.slice(0, 200),
      body: input.body.slice(0, 2000),
      resourceId: input.resourceId,
    }).catch((err: unknown) => {
      logger.warn('生成式应用外部通知投递失败', {
        appId: input.appId,
        type: input.type,
        error: String(err),
      })
    })
  }
}

export async function permissionUserIds(
  tx: Tx,
  appId: string,
  tenantId: string,
): Promise<string[]> {
  const rows = await tx
    .select({ userId: genAppPermissions.userId })
    .from(genAppPermissions)
    .where(
      and(
        eq(genAppPermissions.appId, appId),
        eq(genAppPermissions.tenantId, tenantId),
        eq(genAppPermissions.role, 'data_manager'),
      ),
    )
  return rows.map((row) => row.userId)
}

/**
 * 把 AppSpec 的集合元数据同步成可查询/可写记录的表行。结构变更不删旧行，避免误删历史数据。
 *
 * gen-apps.ts 与 gen-apps-ai.ts 曾各内联一份逐字相同的实现（连 onConflictDoUpdate 的
 * 更新列都一致），两处一起演进必然漂移，现收口为唯一实现，两路由只调用。
 */
export async function syncCollections(tx: Tx, tenantId: string, appId: string, spec: GenAppSpec) {
  if (spec.collections.length === 0) return
  await tx
    .insert(genAppCollections)
    .values(
      spec.collections.map((collection) => ({
        tenantId,
        appId,
        key: collection.key,
        name: collection.name,
        description: collection.description,
        schema: collection as unknown as Record<string, unknown>,
        indexes: collection.indexes,
        version: 1,
      })),
    )
    .onConflictDoUpdate({
      target: [genAppCollections.appId, genAppCollections.key],
      set: {
        name: sql`excluded.name`,
        description: sql`excluded.description`,
        schema: sql`excluded.schema`,
        indexes: sql`excluded.indexes`,
        updatedAt: new Date(),
      },
    })
}

export function recordOut(record: GenAppRecord) {
  return {
    ...record,
    reviewedAt: record.reviewedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
