// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用数据闭环：记录创建/编辑/导入、站内通知、通知配置、外网请求确认与代理。

import type { FastifyInstance } from 'fastify'
import { and, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import {
  genAppCollections,
  genAppExternalRequests,
  genAppJobs,
  genAppNotifications,
  genAppNotifyConfigs,
  genAppRecordEvents,
  genAppRecords,
  withTenant,
} from '@ihui/database'
import { db } from '../db/index.js'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import type { GenAppCollection } from '@ihui/shared/gen-app'
import {
  collectionOf,
  currentUser,
  findOwnerApp,
  findReadableApp,
  notifyUsers,
  permissionUserIds,
  pickPhone,
  recordOut,
  roleForUser,
  specOf,
  tenantOf,
  validateRecordData,
  type Tx,
} from '../services/gen-app-helpers.js'
import { recordQuotaState } from '../services/gen-app-quota.js'

const idParamSchema = z.object({ id: z.uuid({ error: '无效的应用 ID' }) })
const recordParamSchema = z.object({
  id: z.uuid({ error: '无效的应用 ID' }),
  recordId: z.uuid({ error: '无效的记录 ID' }),
})

/** CSV 表头既支持字段 key，也支持中文 name；去掉空白、星号和常见必填标记后再匹配。 */
function mapImportRow(collection: GenAppCollection, raw: Record<string, unknown>) {
  const normalize = (value: string) => value.replace(/[\s*＊（）()]/g, '').toLowerCase()
  const byKey = new Map(collection.fields.map((field) => [field.key.toLowerCase(), field.key]))
  const byName = new Map(collection.fields.map((field) => [normalize(field.name), field.key]))
  const mapped: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(raw)) {
    const target = byKey.get(key.trim().toLowerCase()) ?? byName.get(normalize(key)) ?? key
    if (target) mapped[target] = value
  }
  return mapped
}

const recordCreateSchema = z.object({
  collection: z.string().min(1).max(64),
  data: z.record(z.string(), z.unknown()),
})

const recordDataPatchSchema = z.object({
  data: z.record(z.string(), z.unknown()),
})

const importSchema = z.object({
  collection: z.string().min(1).max(64),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
  idempotencyKey: z.string().max(128).optional(),
})

const notifyConfigSchema = z.object({
  role: z.enum(['owner', 'data_manager', 'visitor']),
  channel: z.enum(['site', 'email', 'sms', 'im']),
  enabled: z.boolean().default(true),
  config: z.record(z.string(), z.unknown()).optional(),
})

const externalCreateSchema = z.object({
  blockId: z.string().min(1).max(64),
  url: z.string().url().max(2000),
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
})

const proxySchema = z.object({
  body: z.string().max(20_000).optional(),
  contentType: z.string().max(128).optional(),
})

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.')
  if (parts.length !== 4) return null
  const nums = parts.map((part) => Number(part))
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null
  return ((nums[0]! << 24) >>> 0) + (nums[1]! << 16) + (nums[2]! << 8) + nums[3]!
}

function inIpv4Cidr(value: number, base: number, bits: number): boolean {
  const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0
  return (value & mask) === (base & mask)
}

function isPrivateIpv4(ip: string): boolean {
  const n = ipv4ToInt(ip)
  if (n === null) return false
  return (
    inIpv4Cidr(n, 0x00000000, 8) || // 0.0.0.0/8
    inIpv4Cidr(n, 0x0a000000, 8) || // 10.0.0.0/8
    inIpv4Cidr(n, 0x64400000, 10) || // 100.64.0.0/10 CGNAT
    inIpv4Cidr(n, 0x7f000000, 8) || // 127.0.0.0/8
    inIpv4Cidr(n, 0xa9fe0000, 16) || // 169.254.0.0/16
    inIpv4Cidr(n, 0xac100000, 12) || // 172.16.0.0/12
    inIpv4Cidr(n, 0xc0a80000, 16) || // 192.168.0.0/16
    inIpv4Cidr(n, 0xc0000000, 24) || // 192.0.0.0/24
    inIpv4Cidr(n, 0xc0000200, 24) || // 192.0.2.0/24 doc
    inIpv4Cidr(n, 0xc6120000, 15) || // 198.18.0.0/15 benchmark
    inIpv4Cidr(n, 0xc6336400, 24) || // 198.51.100.0/24 doc
    inIpv4Cidr(n, 0xcb007100, 24) || // 203.0.113.0/24 doc
    inIpv4Cidr(n, 0xe0000000, 4) || // 224.0.0.0/4 multicast
    inIpv4Cidr(n, 0xf0000000, 4) || // 240.0.0.0/4 reserved
    n === 0xffffffff // 255.255.255.255
  )
}

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) return isPrivateIpv4(ip)
  if (isIP(ip) !== 6) return true
  const normalized = ip.toLowerCase()
  if (normalized === '::1' || normalized === '::') return true
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true // fc00::/7
  if (/^fe[89ab]/.test(normalized)) return true // fe80::/10
  if (normalized.startsWith('::ffff:')) {
    const tail = normalized.slice(7)
    if (isIP(tail) === 4) return isPrivateIpv4(tail)
    const mappedHex = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
    if (mappedHex) {
      const hi = Number.parseInt(mappedHex[1]!, 16)
      const lo = Number.parseInt(mappedHex[2]!, 16)
      return isPrivateIpv4(`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`)
    }
  }
  const mapped = normalized.match(/^([0-9a-f:]+):([0-9.]+)$/)
  if (mapped && isIP(mapped[2]!) === 4) return isPrivateIpv4(mapped[2]!)
  return false
}

function isPrivateHost(hostname: string): boolean {
  const host = hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '')
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return true
  if (isIP(host)) return isPrivateIp(host)
  return false
}

/**
 * SSRF 防线：协议、字面量地址、DNS 解析结果三层都必须是公网 http/https。
 * DNS 解析放在请求前做，代理阶段会再次校验，避免域名解析在审批后改到内网。
 */
async function assertPublicHttpUrl(raw: string): Promise<URL> {
  const target = new URL(raw)
  if (!['http:', 'https:'].includes(target.protocol)) throw new Error('只允许 http/https')
  if (isPrivateHost(target.hostname)) throw new Error('不允许访问内网地址')
  if (isIP(target.hostname.replace(/^\[|\]$/g, ''))) return target
  let addresses: Array<{ address: string }> = []
  try {
    addresses = await lookup(target.hostname.replace(/^\[|\]$/g, ''), { all: true, verbatim: true })
  } catch {
    throw new Error('域名无法解析')
  }
  if (!addresses.length) throw new Error('域名无法解析')
  if (addresses.some((item) => isPrivateIp(item.address))) throw new Error('不允许访问内网地址')
  return target
}

async function findCollectionRow(tx: Tx, appId: string, key: string) {
  const [row] = await tx
    .select()
    .from(genAppCollections)
    .where(and(eq(genAppCollections.appId, appId), eq(genAppCollections.key, key)))
    .limit(1)
  return row ?? null
}

export async function genAppDataRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.post(
    '/:id/records',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '管理方创建一条记录',
        body: recordCreateSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(recordCreateSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权访问'))
        const role = await roleForUser(tx, app, user.userId)
        if (role === 'visitor')
          return reply.status(403).send(error(403, '只有创建者或数据协作者可以创建记录'))
        const collection = collectionOf(specOf(app), body.collection)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))
        const collectionRow = await findCollectionRow(tx, id, collection.key)
        if (!collectionRow) return reply.status(404).send(error(404, '数据集合还没有初始化'))

        const quota = await recordQuotaState(tx, id, tenantId)
        if (quota.limit > 0 && quota.current >= quota.limit) {
          return reply
            .status(429)
            .send(
              error(
                429,
                `该应用记录已达上限（${quota.limit} 条），请先清理旧记录`,
                'APP_RECORD_QUOTA_EXCEEDED',
              ),
            )
        }

        const values = validateRecordData(collection, body.data)
        const [created] = await tx
          .insert(genAppRecords)
          .values({
            tenantId,
            appId: id,
            collectionId: collectionRow.id,
            submitterId: user.userId,
            status: 'approved',
            data: values,
            phoneNormalized: pickPhone(collection, values),
            reviewedBy: user.userId,
            reviewedAt: new Date(),
          })
          .onConflictDoNothing({
            target: [
              genAppRecords.appId,
              genAppRecords.collectionId,
              genAppRecords.phoneNormalized,
            ],
          })
          .returning()
        if (!created) return reply.status(409).send(error(409, '该手机号已提交过'))
        await tx.insert(genAppRecordEvents).values({
          tenantId,
          appId: id,
          recordId: created.id,
          actorId: user.userId,
          type: 'created_by_manager',
          payload: {},
        })
        return reply.status(201).send(success(recordOut(created)))
      })
    },
  )

  server.patch(
    '/:id/records/:recordId/data',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '编辑自己的记录（审核通过后锁定）',
        body: recordDataPatchSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id, recordId } = parseOrThrow(recordParamSchema, request.params)
      const body = parseOrThrow(recordDataPatchSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const role = await roleForUser(tx, app, user.userId)
        const [record] = await tx
          .select()
          .from(genAppRecords)
          .where(
            and(
              eq(genAppRecords.id, recordId),
              eq(genAppRecords.appId, id),
              eq(genAppRecords.tenantId, tenantId),
            ),
          )
          .limit(1)
        if (!record) return reply.status(404).send(error(404, '记录不存在'))
        if (role !== 'owner' && role !== 'data_manager' && record.submitterId !== user.userId) {
          return reply.status(403).send(error(403, '无权编辑这条记录'))
        }
        if (record.status === 'approved' && role !== 'owner' && role !== 'data_manager') {
          return reply.status(409).send(error(409, '审核通过后记录已锁定，只能联系管理方驳回重提'))
        }
        const [collectionRow] = await tx
          .select()
          .from(genAppCollections)
          .where(eq(genAppCollections.id, record.collectionId))
          .limit(1)
        if (!collectionRow) return reply.status(404).send(error(404, '数据集合不存在'))
        const collection = collectionOf(specOf(app), collectionRow.key)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))
        const merged = { ...(record.data ?? {}), ...body.data }
        const values = validateRecordData(collection, merged, { partial: true })
        const nextStatus = collection.permissions.requireReview ? 'pending' : 'approved'
        const [updated] = await tx
          .update(genAppRecords)
          .set({
            data: values,
            status: nextStatus,
            phoneNormalized: pickPhone(collection, values),
            reviewReason: null,
            reviewedAt: null,
            reviewedBy: null,
            updatedAt: new Date(),
          })
          .where(and(eq(genAppRecords.id, recordId), eq(genAppRecords.tenantId, tenantId)))
          .returning()
        await tx.insert(genAppRecordEvents).values({
          tenantId,
          appId: id,
          recordId,
          actorId: user.userId,
          type: 'edited',
          payload: { status: nextStatus },
        })
        return success(recordOut(updated!))
      })
    },
  )

  server.post(
    '/:id/imports',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: 'CSV/Excel 解析后的批量导入',
        body: importSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(importSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const role = await roleForUser(tx, app, user.userId)
        if (role === 'visitor')
          return reply.status(403).send(error(403, '只有创建者或数据协作者可以导入'))
        const collection = collectionOf(specOf(app), body.collection)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))
        const collectionRow = await findCollectionRow(tx, id, collection.key)
        if (!collectionRow) return reply.status(404).send(error(404, '数据集合还没有初始化'))

        const quota = await recordQuotaState(tx, id, tenantId)
        if (quota.limit > 0 && quota.current + body.rows.length > quota.limit) {
          return reply
            .status(429)
            .send(
              error(
                429,
                `该应用记录上限为 ${quota.limit} 条，当前 ${quota.current} 条，本次导入 ${body.rows.length} 条会超限`,
                'APP_RECORD_QUOTA_EXCEEDED',
              ),
            )
        }

        let imported = 0
        let skipped = 0
        const errors: Array<{ row: number; message: string }> = []
        for (const [index, raw] of body.rows.entries()) {
          try {
            const mapped = mapImportRow(collection, raw)
            const values = validateRecordData(collection, mapped)
            const [created] = await tx
              .insert(genAppRecords)
              .values({
                tenantId,
                appId: id,
                collectionId: collectionRow.id,
                submitterId: user.userId,
                status: 'approved',
                data: values,
                phoneNormalized: pickPhone(collection, values),
                reviewedBy: user.userId,
                reviewedAt: new Date(),
              })
              .onConflictDoNothing({
                target: [
                  genAppRecords.appId,
                  genAppRecords.collectionId,
                  genAppRecords.phoneNormalized,
                ],
              })
              .returning({ id: genAppRecords.id })
            if (created) imported += 1
            else skipped += 1
          } catch (err) {
            errors.push({
              row: index + 2,
              message: err instanceof Error ? err.message : '导入失败',
            })
          }
        }
        await tx.insert(genAppJobs).values({
          tenantId,
          appId: id,
          type: 'import',
          status: 'succeeded',
          payload: { collection: collection.key, idempotencyKey: body.idempotencyKey },
          result: { imported, skipped, errors: errors.slice(0, 50) },
          progress: 100,
          createdBy: user.userId,
          startedAt: new Date(),
          finishedAt: new Date(),
        })
        return success({ imported, skipped, errors: errors.slice(0, 50) })
      })
    },
  )

  server.get(
    '/:id/notify-configs',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '读取通知配置' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const items = await tx
          .select()
          .from(genAppNotifyConfigs)
          .where(and(eq(genAppNotifyConfigs.appId, id), eq(genAppNotifyConfigs.tenantId, tenantId)))
        return success(items)
      })
    },
  )

  server.post(
    '/:id/notify-configs',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '保存通知配置',
        body: notifyConfigSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(notifyConfigSchema, request.body)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnerApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const [row] = await tx
          .insert(genAppNotifyConfigs)
          .values({
            tenantId,
            appId: id,
            role: body.role,
            channel: body.channel,
            enabled: body.enabled,
            config: body.config ?? {},
          })
          .onConflictDoUpdate({
            target: [
              genAppNotifyConfigs.appId,
              genAppNotifyConfigs.role,
              genAppNotifyConfigs.channel,
            ],
            set: { enabled: body.enabled, config: body.config ?? {}, updatedAt: new Date() },
          })
          .returning()
        return success(row)
      })
    },
  )

  server.get(
    '/:id/notifications',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '读取我的站内通知' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const items = await tx
          .select()
          .from(genAppNotifications)
          .where(
            and(
              eq(genAppNotifications.appId, id),
              eq(genAppNotifications.tenantId, tenantId),
              eq(genAppNotifications.userId, user.userId),
            ),
          )
          .orderBy(desc(genAppNotifications.createdAt))
          .limit(50)
        return success(
          items.map((item) => ({
            ...item,
            readAt: item.readAt?.toISOString() ?? null,
            createdAt: item.createdAt.toISOString(),
          })),
        )
      })
    },
  )

  server.post(
    '/:id/notifications/:notificationId/read',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '标记通知已读' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const notificationId = z
        .uuid()
        .parse((request.params as { notificationId?: string }).notificationId)
      return withTenant(db, tenantId, async (tx) => {
        const [updated] = await tx
          .update(genAppNotifications)
          .set({ readAt: new Date() })
          .where(
            and(
              eq(genAppNotifications.id, notificationId),
              eq(genAppNotifications.appId, id),
              eq(genAppNotifications.userId, user.userId),
            ),
          )
          .returning({ id: genAppNotifications.id })
        return success({ read: Boolean(updated) })
      })
    },
  )

  server.get(
    '/:id/external-requests',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '列外网请求确认队列' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const role = await roleForUser(tx, app, user.userId)
        if (role === 'visitor')
          return reply.status(403).send(error(403, '只有管理方可以看外网请求'))
        await tx
          .update(genAppExternalRequests)
          .set({ status: 'expired' })
          .where(
            and(
              eq(genAppExternalRequests.appId, id),
              eq(genAppExternalRequests.status, 'pending'),
              sql`${genAppExternalRequests.expiresAt} < now()`,
            ),
          )
        const items = await tx
          .select()
          .from(genAppExternalRequests)
          .where(eq(genAppExternalRequests.appId, id))
          .orderBy(desc(genAppExternalRequests.createdAt))
          .limit(50)
        return success(
          items.map((item) => ({
            ...item,
            expiresAt: item.expiresAt.toISOString(),
            decidedAt: item.decidedAt?.toISOString() ?? null,
            createdAt: item.createdAt.toISOString(),
          })),
        )
      })
    },
  )

  server.post(
    '/:id/external-requests',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '创建一次外网请求，等待管理方确认',
        body: externalCreateSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(externalCreateSchema, request.body)
      try {
        await assertPublicHttpUrl(body.url)
      } catch (err) {
        return reply
          .status(400)
          .send(error(400, err instanceof Error ? err.message : '外网地址不合法'))
      }

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const [row] = await tx
          .insert(genAppExternalRequests)
          .values({
            tenantId,
            appId: id,
            blockId: body.blockId,
            requesterId: user.userId,
            url: body.url,
            method: body.method,
            status: 'pending',
            expiresAt: new Date(Date.now() + 60_000),
          })
          .returning()
        const managers = await permissionUserIds(tx, id, tenantId)
        await notifyUsers(tx, {
          tenantId,
          appId: id,
          userIds: [app.ownerId, ...managers],
          type: 'external_request',
          title: '有新的外网请求待确认',
          body: `${body.method} ${body.url}`,
          resourceId: row!.id,
        })
        return success({
          ...row!,
          expiresAt: row!.expiresAt.toISOString(),
          createdAt: row!.createdAt.toISOString(),
        })
      })
    },
  )

  server.post(
    '/:id/external-requests/:requestId/:decision',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '管理方确认/拒绝外网请求' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const { requestId, decision } = z
        .object({ requestId: z.uuid(), decision: z.enum(['approve', 'reject']) })
        .parse(request.params)
      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const role = await roleForUser(tx, app, user.userId)
        if (role === 'visitor') return reply.status(403).send(error(403, '只有管理方可以确认'))
        const [updated] = await tx
          .update(genAppExternalRequests)
          .set({
            status: decision === 'approve' ? 'approved' : 'rejected',
            decidedBy: user.userId,
            decidedAt: new Date(),
          })
          .where(
            and(eq(genAppExternalRequests.id, requestId), eq(genAppExternalRequests.appId, id)),
          )
          .returning()
        if (!updated) return reply.status(404).send(error(404, '请求不存在'))
        return success({
          ...updated,
          expiresAt: updated.expiresAt.toISOString(),
          createdAt: updated.createdAt.toISOString(),
        })
      })
    },
  )

  server.post(
    '/:id/external-requests/:requestId/proxy',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '代理已批准的外网请求',
        body: proxySchema,
      }),
    },
    async (request, reply) => {
      currentUser(request)
      const tenantId = tenantOf(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const requestId = z.uuid().parse((request.params as { requestId?: string }).requestId)
      const body = parseOrThrow(proxySchema, request.body)
      return withTenant(db, tenantId, async (tx) => {
        const [row] = await tx
          .select()
          .from(genAppExternalRequests)
          .where(
            and(
              eq(genAppExternalRequests.id, requestId),
              eq(genAppExternalRequests.appId, id),
              eq(genAppExternalRequests.tenantId, tenantId),
            ),
          )
          .limit(1)
        if (!row) return reply.status(404).send(error(404, '请求不存在'))
        if (row.status !== 'approved') return reply.status(403).send(error(403, '请求还没有被批准'))
        if (row.expiresAt.getTime() < Date.now())
          return reply.status(410).send(error(410, '请求已超时'))
        try {
          await assertPublicHttpUrl(row.url)
        } catch (err) {
          return reply
            .status(400)
            .send(error(400, err instanceof Error ? err.message : '外网地址不合法'))
        }
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 10_000)
        try {
          const response = await fetch(row.url, {
            method: row.method,
            headers: body.contentType ? { 'content-type': body.contentType } : undefined,
            body: ['GET', 'HEAD'].includes(row.method) ? undefined : body.body,
            redirect: 'manual',
            signal: controller.signal,
          })
          if (response.status >= 300 && response.status < 400) {
            return reply.status(400).send(error(400, '不允许自动跟随重定向'))
          }
          const contentType = response.headers.get('content-type') ?? 'text/plain'
          const text = (await response.text()).slice(0, 200_000)
          await tx
            .update(genAppExternalRequests)
            .set({
              responseMeta: { status: response.status, contentType, bytes: text.length },
              status: 'approved',
            })
            .where(eq(genAppExternalRequests.id, requestId))
          return success({ status: response.status, contentType, body: text })
        } catch (err) {
          return reply
            .status(502)
            .send(error(502, err instanceof Error ? err.message : '外网请求失败'))
        } finally {
          clearTimeout(timer)
        }
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
