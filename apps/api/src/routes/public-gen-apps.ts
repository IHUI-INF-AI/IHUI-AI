// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用平台公开态 API（V1 骨架）：登录后访问、访客提交/查看/编辑自己的记录。

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  genAppAssets,
  genAppCollections,
  genAppPermissions,
  genAppRecordEvents,
  genAppRecords,
  genAppSquareMeta,
  genApps,
} from '@ihui/database'
import { withTenant } from '@ihui/database'
import { db } from '../db/index.js'
import { genAppCollectionSchema } from '@ihui/shared/gen-app'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { error, success, parseOrThrow } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import {
  currentUser,
  notifyUsers,
  permissionUserIds,
  pickPhone,
  recordOut,
  validateRecordData,
} from '../services/gen-app-helpers.js'
import { recordQuotaState } from '../services/gen-app-quota.js'
import { signAsset, signedUrl } from './gen-app-assets.js'

const codeParamSchema = z.object({
  code: z.string().trim().min(1).max(128),
})

const collectionParamSchema = z.object({
  code: z.string().trim().min(1).max(128),
  collectionKey: z.string().trim().min(1).max(64),
})

const recordParamSchema = z.object({
  code: z.string().trim().min(1).max(128),
  collectionKey: z.string().trim().min(1).max(64),
  recordId: z.uuid(),
})

const submitSchema = z.object({
  data: z.record(z.string(), z.unknown()),
})

const listMineSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

function requireTenant(request: FastifyRequest): string | null {
  return request.tenantId ?? null
}

function normalizePhone(value: unknown): string | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const digits = String(value).replace(/[^\d]/g, '')
  if (!digits) return null
  return digits.slice(-11)
}

function phoneFieldKey(collection: { schema: Record<string, unknown> }): string | null {
  const parsed = genAppCollectionSchema.safeParse(collection.schema)
  if (!parsed.success) return null
  return parsed.data.fields.find((field) => field.type === 'phone')?.key ?? null
}

async function findPublishedApp(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  tenantId: string,
  code: string,
) {
  const [app] = await tx
    .select()
    .from(genApps)
    .where(
      and(
        eq(genApps.tenantId, tenantId),
        isNull(genApps.deletedAt),
        eq(genApps.status, 'published'),
        or(eq(genApps.shortCode, code), eq(genApps.slug, code)),
      ),
    )
    .limit(1)
  return app ?? null
}

async function findCollection(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  appId: string,
  tenantId: string,
  key: string,
) {
  const [collection] = await tx
    .select()
    .from(genAppCollections)
    .where(
      and(
        eq(genAppCollections.appId, appId),
        eq(genAppCollections.tenantId, tenantId),
        eq(genAppCollections.key, key),
      ),
    )
    .limit(1)
  return collection ?? null
}

export async function publicGenAppRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.get(
    '/:code',
    { schema: buildSchema({ tags: ['生成式应用公开页'], summary: '读取已发布应用' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { code } = parseOrThrow(codeParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findPublishedApp(tx, tenantId, code)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))
        const collections = await tx
          .select({
            id: genAppCollections.id,
            tenantId: genAppCollections.tenantId,
            appId: genAppCollections.appId,
            key: genAppCollections.key,
            name: genAppCollections.name,
            description: genAppCollections.description,
            schema: genAppCollections.schema,
            indexes: genAppCollections.indexes,
            version: genAppCollections.version,
          })
          .from(genAppCollections)
          .where(eq(genAppCollections.appId, app.id))

        const [permission] = await tx
          .select({ role: genAppPermissions.role })
          .from(genAppPermissions)
          .where(
            and(eq(genAppPermissions.appId, app.id), eq(genAppPermissions.userId, user.userId)),
          )
          .limit(1)
        const role =
          app.ownerId === user.userId
            ? 'owner'
            : permission?.role === 'data_manager'
              ? 'data_manager'
              : 'visitor'

        // 广场访问计数:只统计已发布的公开访问,作者本人打开不计入。
        // 更新失败不影响页面读取(计数是运营指标,不是访问前提)。
        if (app.listed && role === 'visitor') {
          await tx
            .update(genAppSquareMeta)
            .set({ viewsCount: sql`${genAppSquareMeta.viewsCount} + 1` })
            .where(eq(genAppSquareMeta.appId, app.id))
            .catch(() => undefined)
        }

        return success({
          app: {
            id: app.id,
            name: app.name,
            slug: app.slug,
            shortCode: app.shortCode,
            description: app.description,
            icon: app.icon,
            cover: app.cover,
            publishedVersion: app.publishedVersion,
            spec: app.publishedSpec ?? app.spec,
            publishedAt: app.publishedAt,
          },
          collections,
          viewer: { userId: user.userId, role },
        })
      })
    },
  )

  server.get(
    '/:code/records/:collectionKey',
    {
      schema: buildSchema({
        tags: ['生成式应用公开页'],
        summary: '列出记录（管理方看全部，访客看自己）',
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { code, collectionKey } = parseOrThrow(collectionParamSchema, request.params)
      const query = parseOrThrow(
        z.object({
          status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional(),
          page: z.coerce.number().int().min(1).default(1),
          pageSize: z.coerce.number().int().min(1).max(100).default(20),
        }),
        request.query,
      )

      return withTenant(db, tenantId, async (tx) => {
        const app = await findPublishedApp(tx, tenantId, code)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))
        const collection = await findCollection(tx, app.id, tenantId, collectionKey)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))
        const [permission] = await tx
          .select({ role: genAppPermissions.role })
          .from(genAppPermissions)
          .where(
            and(eq(genAppPermissions.appId, app.id), eq(genAppPermissions.userId, user.userId)),
          )
          .limit(1)
        const canManage = app.ownerId === user.userId || permission?.role === 'data_manager'
        const where = [
          eq(genAppRecords.appId, app.id),
          eq(genAppRecords.collectionId, collection.id),
          eq(genAppRecords.tenantId, tenantId),
          canManage ? undefined : eq(genAppRecords.submitterId, user.userId),
          query.status ? eq(genAppRecords.status, query.status) : undefined,
        ].filter(Boolean)
        const [items, countRows] = await Promise.all([
          tx
            .select()
            .from(genAppRecords)
            .where(and(...where))
            .orderBy(desc(genAppRecords.createdAt))
            .limit(query.pageSize)
            .offset((query.page - 1) * query.pageSize),
          tx
            .select({ count: sql<number>`count(*)::int` })
            .from(genAppRecords)
            .where(and(...where)),
        ])
        return success({
          items,
          total: Number(countRows[0]?.count ?? 0),
          page: query.page,
          pageSize: query.pageSize,
          canManage,
        })
      })
    },
  )

  server.get(
    '/:code/records/:collectionKey/mine',
    { schema: buildSchema({ tags: ['生成式应用公开页'], summary: '列出我的提交' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { code, collectionKey } = parseOrThrow(collectionParamSchema, request.params)
      const query = parseOrThrow(listMineSchema, request.query)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findPublishedApp(tx, tenantId, code)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))
        const collection = await findCollection(tx, app.id, tenantId, collectionKey)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))

        const [items, countRows] = await Promise.all([
          tx
            .select()
            .from(genAppRecords)
            .where(
              and(
                eq(genAppRecords.appId, app.id),
                eq(genAppRecords.collectionId, collection.id),
                eq(genAppRecords.tenantId, tenantId),
                eq(genAppRecords.submitterId, user.userId),
              ),
            )
            .orderBy(desc(genAppRecords.createdAt))
            .limit(query.pageSize)
            .offset((query.page - 1) * query.pageSize),
          tx
            .select({ count: sql<number>`count(*)::int` })
            .from(genAppRecords)
            .where(
              and(
                eq(genAppRecords.appId, app.id),
                eq(genAppRecords.collectionId, collection.id),
                eq(genAppRecords.tenantId, tenantId),
                eq(genAppRecords.submitterId, user.userId),
              ),
            ),
        ])

        return success({
          items,
          total: Number(countRows[0]?.count ?? 0),
          page: query.page,
          pageSize: query.pageSize,
        })
      })
    },
  )

  server.post(
    '/:code/records/:collectionKey',
    {
      schema: buildSchema({
        tags: ['生成式应用公开页'],
        summary: '提交记录',
        body: submitSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { code, collectionKey } = parseOrThrow(collectionParamSchema, request.params)
      const body = parseOrThrow(submitSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findPublishedApp(tx, tenantId, code)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))
        const collection = await findCollection(tx, app.id, tenantId, collectionKey)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))

        const spec = genAppCollectionSchema.safeParse(collection.schema)
        if (!spec.success) {
          return reply.status(500).send(error(500, '集合 schema 非法'))
        }
        if (!spec.data.permissions.visitorSubmit) {
          return reply.status(403).send(error(403, '该集合不允许访客提交'))
        }

        let values: Record<string, unknown>
        try {
          values = validateRecordData(spec.data, body.data)
        } catch (err) {
          return reply
            .status(400)
            .send(error(400, err instanceof Error ? err.message : '表单填写不正确'))
        }
        const phoneNormalized = pickPhone(spec.data, values)

        const quota = await recordQuotaState(tx, app.id, tenantId)
        if (quota.limit > 0 && quota.current >= quota.limit) {
          return reply
            .status(429)
            .send(
              error(
                429,
                '该应用提交数量已达上限，暂时无法继续接收新记录',
                'APP_RECORD_QUOTA_EXCEEDED',
              ),
            )
        }

        if (phoneNormalized) {
          const [existing] = await tx
            .select({ id: genAppRecords.id })
            .from(genAppRecords)
            .where(
              and(
                eq(genAppRecords.appId, app.id),
                eq(genAppRecords.collectionId, collection.id),
                eq(genAppRecords.tenantId, tenantId),
                eq(genAppRecords.phoneNormalized, phoneNormalized),
              ),
            )
            .limit(1)
          if (existing) {
            return reply.status(409).send(error(409, '该手机号已提交过，请勿重复提交'))
          }
        }

        const [created] = await tx
          .insert(genAppRecords)
          .values({
            tenantId,
            appId: app.id,
            collectionId: collection.id,
            submitterId: user.userId,
            status: spec.data.permissions.requireReview ? 'pending' : 'approved',
            data: values,
            phoneNormalized,
          })
          .onConflictDoNothing({
            target: [
              genAppRecords.appId,
              genAppRecords.collectionId,
              genAppRecords.phoneNormalized,
            ],
          })
          .returning()

        if (!created) {
          return reply.status(409).send(error(409, '该手机号已提交过，请勿重复提交'))
        }

        // 广场运营指标：提交数与排行分只在公开提交成功后累加;失败/重复提交不计数。
        await tx
          .update(genAppSquareMeta)
          .set({
            submissionsCount: sql`${genAppSquareMeta.submissionsCount} + 1`,
            rankScore: sql`${genAppSquareMeta.rankScore} + 10`,
          })
          .where(eq(genAppSquareMeta.appId, app.id))
          .catch(() => undefined)

        await tx.insert(genAppRecordEvents).values({
          tenantId,
          appId: app.id,
          recordId: created.id,
          actorId: user.userId,
          type: 'record.created',
          payload: { collection: collectionKey },
        })

        const managers = await permissionUserIds(tx, app.id, tenantId)
        await notifyUsers(tx, {
          tenantId,
          appId: app.id,
          userIds: [app.ownerId, ...managers],
          type: 'record_submitted',
          title: `「${app.name}」有新提交`,
          body: `集合 ${collection.name} 收到一条新记录，等待审核。`,
          resourceId: created.id,
        })

        return reply.status(201).send(success(recordOut(created)))
      })
    },
  )

  server.patch(
    '/:code/records/:collectionKey/:recordId',
    {
      schema: buildSchema({
        tags: ['生成式应用公开页'],
        summary: '编辑自己的提交',
        body: submitSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { code, collectionKey, recordId } = parseOrThrow(recordParamSchema, request.params)
      const body = parseOrThrow(submitSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findPublishedApp(tx, tenantId, code)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))
        const collection = await findCollection(tx, app.id, tenantId, collectionKey)
        if (!collection) return reply.status(404).send(error(404, '数据集合不存在'))

        const spec = genAppCollectionSchema.safeParse(collection.schema)
        if (!spec.success) {
          return reply.status(500).send(error(500, '集合 schema 非法'))
        }
        if (!spec.data.permissions.visitorEditOwn) {
          return reply.status(403).send(error(403, '该集合不允许访客编辑'))
        }

        const [record] = await tx
          .select()
          .from(genAppRecords)
          .where(
            and(
              eq(genAppRecords.id, recordId),
              eq(genAppRecords.appId, app.id),
              eq(genAppRecords.collectionId, collection.id),
              eq(genAppRecords.tenantId, tenantId),
              eq(genAppRecords.submitterId, user.userId),
            ),
          )
          .limit(1)
        if (!record) return reply.status(404).send(error(404, '记录不存在或无权编辑'))
        if (record.status === 'approved') {
          return reply.status(409).send(error(409, '已通过记录已锁定，不能直接编辑'))
        }

        const phoneKey = phoneFieldKey(collection)
        const phoneNormalized = phoneKey ? normalizePhone(body.data[phoneKey]) : null
        if (phoneKey && !phoneNormalized) {
          return reply.status(400).send(error(400, '手机号格式不正确'))
        }

        let values: Record<string, unknown>
        try {
          values = validateRecordData(
            spec.data,
            { ...(record.data ?? {}), ...body.data },
            { partial: true },
          )
        } catch (err) {
          return reply
            .status(400)
            .send(error(400, err instanceof Error ? err.message : '表单填写不正确'))
        }

        const [updated] = await tx
          .update(genAppRecords)
          .set({
            data: values,
            phoneNormalized,
            status: spec.data.permissions.requireReview ? 'pending' : 'approved',
            reviewReason: null,
            reviewedBy: null,
            reviewedAt: null,
            updatedAt: new Date(),
          })
          .where(eq(genAppRecords.id, recordId))
          .returning()

        await tx.insert(genAppRecordEvents).values({
          tenantId,
          appId: app.id,
          recordId,
          actorId: user.userId,
          type: 'record.updated_by_submitter',
          payload: { collection: collectionKey },
        })

        const managers = await permissionUserIds(tx, app.id, tenantId)
        await notifyUsers(tx, {
          tenantId,
          appId: app.id,
          userIds: [app.ownerId, ...managers],
          type: 'record_resubmitted',
          title: `「${app.name}」有记录重新提交`,
          body: `集合 ${collection.name} 的记录已修改，重新进入审核。`,
          resourceId: recordId,
        })

        return success(recordOut(updated!))
      })
    },
  )

  server.get(
    '/:code/assets/:assetId/url',
    { schema: buildSchema({ tags: ['生成式应用公开页'], summary: '签发公开页资产访问地址' }) },
    async (request, reply) => {
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { code, assetId } = parseOrThrow(
        z.object({ code: z.string().trim().min(1).max(128), assetId: z.uuid() }),
        request.params,
      )

      return withTenant(db, tenantId, async (tx) => {
        const app = await findPublishedApp(tx, tenantId, code)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))
        const [asset] = await tx
          .select({ id: genAppAssets.id })
          .from(genAppAssets)
          .where(
            and(
              eq(genAppAssets.id, assetId),
              eq(genAppAssets.appId, app.id),
              eq(genAppAssets.tenantId, tenantId),
            ),
          )
          .limit(1)
        if (!asset) return reply.status(404).send(error(404, '资产不存在'))
        const { expiresAt, sig } = signAsset(asset.id)
        return success({ url: signedUrl(asset.id, expiresAt, sig), expiresAt })
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
