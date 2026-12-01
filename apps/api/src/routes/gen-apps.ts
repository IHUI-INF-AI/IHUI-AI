// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用平台编辑态 API（V1 骨架）。

import type { FastifyInstance, FastifyRequest } from 'fastify'
import { and, desc, eq, gte, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { randomBytes } from 'node:crypto'
import {
  genApps,
  genAppCollections,
  genAppCodeBlocks,
  genAppJobs,
  genAppPermissions,
  genAppRecordEvents,
  genAppRecords,
  genAppSquareMeta,
  genAppVersions,
  type Database,
} from '@ihui/database'
import { withTenant } from '@ihui/database'
import { db } from '../db/index.js'
import { filterSensitiveContent } from '../db/sensitive-words-queries.js'
import {
  genAppSpecSchema,
  genAppPermissionManifestSchema,
  genAppListQuerySchema,
  type GenAppListQuery,
  type GenAppSpec,
} from '@ihui/shared/gen-app'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { error, success, parseOrThrow } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import { currentUser, notifyUsers, roleForUser } from '../services/gen-app-helpers.js'

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0]

/**
 * 广场自动上架三项硬门槛的最后一道服务端复核(2026-11-29 立):
 * 1) 代码签名/检查状态由 publish 主流程前置拦截;
 * 2) 权限清单与源码实际能力一致;
 * 3) 内容合规 + 体积/结构性能上限。
 * 任一不满足只允许“发布但不上架”,不影响已分享链接的可用性。
 */
async function validateSquareListing(
  spec: GenAppSpec,
  codeRows: Array<{ blockId: string; source: string; manifest: unknown }>,
): Promise<string | null> {
  const serialized = JSON.stringify(spec)
  if (Buffer.byteLength(serialized, 'utf8') > 512 * 1024) return 'AppSpec 超过 512KB 体积上限'
  if (spec.pages.length > 50) return '页面数量超过 50 页上限'
  if (spec.collections.length > 50) return '数据集合超过 50 个上限'
  for (const page of spec.pages) {
    if (page.blocks.length > 200) return `页面「${page.title}」区块超过 200 个上限`
  }

  for (const row of codeRows) {
    const parsed = genAppPermissionManifestSchema.safeParse(row.manifest)
    if (!parsed.success) return `自定义代码区块「${row.blockId}」权限清单不合法`
    const manifest = parsed.data
    const usesData = /\bGenAppBridge\b|\.data\s*\.\s*(?:query|mutate)\b/.test(row.source)
    if (usesData && manifest.dataScopes.length === 0) {
      return `自定义代码区块「${row.blockId}」调用了数据桥但未声明数据范围`
    }
    const usesNetwork = /\b(?:net\s*\.\s*fetch|fetch\s*\()/.test(row.source)
    if (usesNetwork && !manifest.network.enabled) {
      return `自定义代码区块「${row.blockId}」调用了网络能力但未申请网络权限`
    }
  }

  const text: string[] = []
  const walk = (value: unknown, key?: string) => {
    if (value === null || value === undefined) return
    if (typeof value === 'string') {
      if (key !== 'code' && key !== 'compiledCode' && key !== 'manifest' && key !== 'source')
        text.push(value)
      return
    }
    if (Array.isArray(value)) {
      for (const item of value) walk(item)
      return
    }
    if (typeof value === 'object') {
      for (const [childKey, child] of Object.entries(value as Record<string, unknown>))
        walk(child, childKey)
    }
  }
  walk(spec)
  const { hit, hits } = await filterSensitiveContent(text.join('\n').slice(0, 200_000))
  if (hit) {
    return `内容合规检查未通过(命中 ${hits.length} 处敏感内容,请修改页面文案后再上架)`
  }
  return null
}

const idParamSchema = z.object({
  id: z.uuid({ error: '无效的应用 ID' }),
})

const appCreateSchema = z.object({
  name: z.string().trim().min(1).max(128),
  slug: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .regex(/^[a-z0-9][a-z0-9-]*$/, 'slug 只能是小写字母、数字、短横线')
    .optional(),
  shortCode: z
    .string()
    .trim()
    .min(4)
    .max(16)
    .regex(/^[a-zA-Z0-9]+$/, 'shortCode 只能是字母数字')
    .optional(),
  spec: genAppSpecSchema.optional(),
})

const appPatchSchema = z
  .object({
    name: z.string().trim().min(1).max(128).optional(),
    description: z.string().max(2000).nullable().optional(),
    icon: z.string().max(512).nullable().optional(),
    cover: z.string().max(512).nullable().optional(),
    category: z.string().max(64).nullable().optional(),
    tags: z.array(z.string().max(32)).max(30).optional(),
    spec: genAppSpecSchema.optional(),
  })
  .refine((v) => Object.values(v).some((v2) => v2 !== undefined), {
    message: '至少提供一个要修改的字段',
  })

const publishSchema = z.object({
  spec: genAppSpecSchema.optional(),
  listed: z.boolean().default(false),
  category: z.string().max(64).optional(),
  tags: z.array(z.string().max(32)).max(30).optional(),
})

const rollbackSchema = z.object({
  version: z.coerce.number().int().positive(),
})

const collectionCreateSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z_][a-zA-Z0-9_]*$/, '集合 key 必须是合法标识符'),
  name: z.string().trim().min(1).max(100),
  description: z.string().max(1000).optional(),
  schema: z.record(z.string(), z.unknown()),
  indexes: z.array(z.string().max(64)).max(100).default([]),
  version: z.number().int().positive().default(1),
})

const collectionPatchSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  description: z.string().max(1000).nullable().optional(),
  schema: z.record(z.string(), z.unknown()).optional(),
  indexes: z.array(z.string().max(64)).max(100).optional(),
  version: z.number().int().positive().optional(),
})

const recordQuerySchema = z.object({
  collection: z.string().min(1).max(64).optional(),
  status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const recordPatchSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected', 'cancelled']),
  reason: z.string().max(1000).optional(),
})

const permissionPatchSchema = z.object({
  userId: z.uuid(),
  role: z.enum(['data_manager', 'visitor']),
})

function requireTenant(request: FastifyRequest): string | null {
  return request.tenantId ?? null
}

function slugify(input: string): string {
  const ascii = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return ascii || 'app'
}

function randomShortCode(length = 6): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyz23456789'
  const bytes = randomBytes(length)
  let out = ''
  for (let i = 0; i < length; i++) out += alphabet[bytes[i]! % alphabet.length]
  return out
}

function defaultSpec(name: string): GenAppSpec {
  return genAppSpecSchema.parse({
    schemaVersion: 1,
    name,
    theme: { palette: 'education-green', mode: 'light', radius: 'md' },
    pages: [
      {
        id: 'home',
        path: '',
        title: '首页',
        kind: 'home',
        nav: { order: 0, hidden: false },
        blocks: [],
      },
    ],
    collections: [],
  })
}

async function findOwnedApp(tx: Tx, appId: string, tenantId: string, userId: string) {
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

async function findReadableApp(tx: Tx, appId: string, tenantId: string, userId: string) {
  const [app] = await tx
    .select()
    .from(genApps)
    .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId), isNull(genApps.deletedAt)))
    .limit(1)
  if (!app) return null
  if (app.ownerId === userId) return app

  const [permission] = await tx
    .select()
    .from(genAppPermissions)
    .where(and(eq(genAppPermissions.appId, appId), eq(genAppPermissions.userId, userId)))
    .limit(1)
  if (!permission) return null
  return app
}

async function canManageData(tx: Tx, appId: string, tenantId: string, userId: string) {
  const [app] = await tx
    .select({ ownerId: genApps.ownerId })
    .from(genApps)
    .where(and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId), isNull(genApps.deletedAt)))
    .limit(1)
  if (!app) return false
  if (app.ownerId === userId) return true

  const [permission] = await tx
    .select({ role: genAppPermissions.role })
    .from(genAppPermissions)
    .where(and(eq(genAppPermissions.appId, appId), eq(genAppPermissions.userId, userId)))
    .limit(1)
  return permission?.role === 'data_manager'
}

async function cleanupVersions(tx: Tx, appId: string) {
  const rows = await tx
    .select({ id: genAppVersions.id })
    .from(genAppVersions)
    .where(eq(genAppVersions.appId, appId))
    .orderBy(desc(genAppVersions.version))
  const extra = rows.slice(5).map((r) => r.id)
  if (extra.length > 0) {
    await tx.delete(genAppVersions).where(inArray(genAppVersions.id, extra))
  }
}

/** 把 AppSpec 的集合元数据同步成可查询/可写记录的表行。结构变更不删旧行，避免误删历史数据。 */
async function syncCollections(tx: Tx, tenantId: string, appId: string, spec: GenAppSpec) {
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

export async function genAppRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.get(
    '/',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '列出当前租户下我可见的生成应用',
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const query = parseOrThrow<GenAppListQuery>(genAppListQuerySchema, request.query)

      return withTenant(db, tenantId, async (tx) => {
        const memberships = await tx
          .select({ appId: genAppPermissions.appId })
          .from(genAppPermissions)
          .where(
            and(
              eq(genAppPermissions.tenantId, tenantId),
              eq(genAppPermissions.userId, user.userId),
            ),
          )
        const memberAppIds = memberships.map((m) => m.appId)

        const where = [
          eq(genApps.tenantId, tenantId),
          isNull(genApps.deletedAt),
          query.status ? eq(genApps.status, query.status) : undefined,
          query.q ? sql`${genApps.name} ILIKE ${`%${query.q}%`}` : undefined,
          or(
            eq(genApps.ownerId, user.userId),
            memberAppIds.length > 0 ? inArray(genApps.id, memberAppIds) : sql`false`,
          ),
        ].filter(Boolean)

        const [apps, countRows] = await Promise.all([
          tx
            .select({
              id: genApps.id,
              name: genApps.name,
              description: genApps.description,
              slug: genApps.slug,
              shortCode: genApps.shortCode,
              status: genApps.status,
              icon: genApps.icon,
              cover: genApps.cover,
              version: genApps.version,
              publishedVersion: genApps.publishedVersion,
              pageCount: genApps.pageCount,
              collectionCount: genApps.collectionCount,
              listed: genApps.listed,
              publishedAt: genApps.publishedAt,
              updatedAt: genApps.updatedAt,
              createdAt: genApps.createdAt,
            })
            .from(genApps)
            .where(and(...where))
            .orderBy(desc(genApps.updatedAt))
            .limit(query.pageSize)
            .offset((query.page - 1) * query.pageSize),
          tx
            .select({ count: sql<number>`count(*)::int` })
            .from(genApps)
            .where(and(...where)),
        ])

        return success({
          items: apps.map((app) => ({
            ...app,
            publishedAt: app.publishedAt?.toISOString() ?? null,
            updatedAt: app.updatedAt.toISOString(),
            createdAt: app.createdAt.toISOString(),
          })),
          total: countRows[0]?.count ?? 0,
          page: query.page,
          pageSize: query.pageSize,
        })
      })
    },
  )

  server.post(
    '/',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '创建生成应用（草稿）',
        body: appCreateSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const body = parseOrThrow(appCreateSchema, request.body)
      const spec = body.spec ?? defaultSpec(body.name)

      return withTenant(db, tenantId, async (tx) => {
        // 用户维度配额：默认 50 个未删除应用；可用 GEN_APP_MAX_APPS_PER_USER 调整。
        const quota = Number(process.env.GEN_APP_MAX_APPS_PER_USER ?? 50)
        const [ownedCount] = await tx
          .select({ count: sql<number>`count(*)::int` })
          .from(genApps)
          .where(
            and(
              eq(genApps.tenantId, tenantId),
              eq(genApps.ownerId, user.userId),
              isNull(genApps.deletedAt),
            ),
          )
        if (Number(ownedCount?.count ?? 0) >= quota) {
          return reply
            .status(429)
            .send(
              error(
                429,
                `应用数量已达上限（${quota} 个），请先删除不再使用的应用`,
                'APP_QUOTA_EXCEEDED',
              ),
            )
        }

        let slug = body.slug ?? slugify(body.name)
        const baseSlug = slug
        for (let i = 0; i < 50; i++) {
          const [existing] = await tx
            .select({ id: genApps.id })
            .from(genApps)
            .where(and(eq(genApps.tenantId, tenantId), eq(genApps.slug, slug)))
            .limit(1)
          if (!existing) break
          slug = `${baseSlug}-${i + 2}`
        }

        let shortCode = body.shortCode ?? randomShortCode()
        if (!body.shortCode) {
          for (let i = 0; i < 10; i++) {
            const [existing] = await tx
              .select({ id: genApps.id })
              .from(genApps)
              .where(eq(genApps.shortCode, shortCode))
              .limit(1)
            if (!existing) break
            shortCode = randomShortCode()
          }
        }

        const [created] = await tx
          .insert(genApps)
          .values({
            tenantId,
            ownerId: user.userId,
            slug,
            shortCode,
            name: body.name,
            status: 'draft',
            spec: spec as unknown as Record<string, unknown>,
            pageCount: spec.pages.length,
            collectionCount: spec.collections.length,
            aiConfig: spec.ai as unknown as Record<string, unknown>,
          })
          .returning()

        if (spec.collections.length > 0) {
          await tx.insert(genAppCollections).values(
            spec.collections.map((collection) => ({
              tenantId,
              appId: created!.id,
              key: collection.key,
              name: collection.name,
              description: collection.description,
              schema: collection as unknown as Record<string, unknown>,
              indexes: collection.indexes,
              version: 1,
            })),
          )
        }

        return reply.status(201).send(success(created))
      })
    },
  )

  server.get(
    '/:id',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '读取生成应用' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        return success(app)
      })
    },
  )

  /**
   * 基础分析：访问、公开提交、转化率、收藏、记录状态与集合分布。
   * 访问/公开提交来自广场元数据的累计计数；记录状态与趋势来自 gen_app_records。
   * 仅 owner / data_manager 可读，visitor 不能看到经营数据。
   */
  server.get(
    '/:id/analytics',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '读取应用基础分析',
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const role = await roleForUser(tx, app, user.userId)
        if (role === 'visitor') {
          return reply.status(403).send(error(403, '只有创建者或数据协作者可以查看分析'))
        }

        const [meta] = await tx
          .select()
          .from(genAppSquareMeta)
          .where(and(eq(genAppSquareMeta.appId, id), eq(genAppSquareMeta.tenantId, tenantId)))
          .limit(1)

        const [statusRows, collections, collectionStatusRows] = await Promise.all([
          tx
            .select({ status: genAppRecords.status, count: sql<number>`count(*)::int` })
            .from(genAppRecords)
            .where(and(eq(genAppRecords.appId, id), eq(genAppRecords.tenantId, tenantId)))
            .groupBy(genAppRecords.status),
          tx
            .select({
              id: genAppCollections.id,
              key: genAppCollections.key,
              name: genAppCollections.name,
            })
            .from(genAppCollections)
            .where(and(eq(genAppCollections.appId, id), eq(genAppCollections.tenantId, tenantId))),
          tx
            .select({
              collectionId: genAppRecords.collectionId,
              status: genAppRecords.status,
              count: sql<number>`count(*)::int`,
            })
            .from(genAppRecords)
            .where(and(eq(genAppRecords.appId, id), eq(genAppRecords.tenantId, tenantId)))
            .groupBy(genAppRecords.collectionId, genAppRecords.status),
        ])

        const statusCounts: Record<string, number> = {
          pending: 0,
          approved: 0,
          rejected: 0,
          cancelled: 0,
        }
        for (const row of statusRows) statusCounts[String(row.status)] = Number(row.count)

        const collectionCounts = new Map<string, Record<string, number>>()
        for (const row of collectionStatusRows) {
          const current = collectionCounts.get(row.collectionId) ?? {
            pending: 0,
            approved: 0,
            rejected: 0,
            cancelled: 0,
          }
          current[String(row.status)] = Number(row.count)
          collectionCounts.set(row.collectionId, current)
        }

        const since = new Date()
        since.setUTCDate(since.getUTCDate() - 13)
        since.setUTCHours(0, 0, 0, 0)
        const dayExpr = sql<string>`to_char(${genAppRecords.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`
        const trendRows = await tx
          .select({ date: dayExpr, count: sql<number>`count(*)::int` })
          .from(genAppRecords)
          .where(
            and(
              eq(genAppRecords.appId, id),
              eq(genAppRecords.tenantId, tenantId),
              gte(genAppRecords.createdAt, since),
            ),
          )
          .groupBy(dayExpr)
        const trendMap = new Map(trendRows.map((row) => [row.date, Number(row.count)]))
        const trend: Array<{ date: string; count: number }> = []
        for (let offset = 13; offset >= 0; offset -= 1) {
          const day = new Date()
          day.setUTCDate(day.getUTCDate() - offset)
          const key = day.toISOString().slice(0, 10)
          trend.push({ date: key, count: trendMap.get(key) ?? 0 })
        }

        const totalRecords = Object.values(statusCounts).reduce((sum, count) => sum + count, 0)
        const views = Number(meta?.viewsCount ?? 0)
        const publicSubmissions = Number(meta?.submissionsCount ?? 0)
        // 公开提交可能来自 API 直调或历史测试数据，不能保证一定小于页面访问量。
        // 访问样本不足时返回 null，避免展示 10100% 这类失真转化率。
        const conversionRate =
          views > 0 && publicSubmissions <= views
            ? Math.round((publicSubmissions / views) * 1000) / 10
            : null

        return success({
          summary: {
            views,
            publicSubmissions,
            conversionRate,
            favorites: Number(meta?.favoritesCount ?? 0),
            recordsTotal: totalRecords,
            pending: statusCounts.pending ?? 0,
            approved: statusCounts.approved ?? 0,
            rejected: statusCounts.rejected ?? 0,
            cancelled: statusCounts.cancelled ?? 0,
          },
          trend,
          collections: collections.map((collection) => {
            const counts = collectionCounts.get(collection.id) ?? {}
            const total = ['pending', 'approved', 'rejected', 'cancelled'].reduce(
              (sum, key) => sum + Number(counts[key] ?? 0),
              0,
            )
            return {
              key: collection.key,
              name: collection.name,
              total,
              pending: Number(counts.pending ?? 0),
              approved: Number(counts.approved ?? 0),
              rejected: Number(counts.rejected ?? 0),
              cancelled: Number(counts.cancelled ?? 0),
            }
          }),
          meta: {
            listed: Boolean(meta?.listed),
            viewsSince: meta?.createdAt?.toISOString() ?? null,
            generatedAt: new Date().toISOString(),
          },
        })
      })
    },
  )

  server.patch(
    '/:id',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '更新生成应用草稿',
        body: appPatchSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(appPatchSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权修改'))

        const patch: Record<string, unknown> = { updatedAt: new Date() }
        if (body.name !== undefined) patch.name = body.name
        if (body.description !== undefined) patch.description = body.description
        if (body.icon !== undefined) patch.icon = body.icon
        if (body.cover !== undefined) patch.cover = body.cover
        if (body.category !== undefined) patch.category = body.category
        if (body.tags !== undefined) patch.tags = body.tags
        if (body.spec !== undefined) {
          patch.spec = body.spec
          patch.pageCount = body.spec.pages.length
          patch.collectionCount = body.spec.collections.length
          patch.aiConfig = body.spec.ai
          await syncCollections(tx, tenantId, id, body.spec)
        }

        const [updated] = await tx
          .update(genApps)
          .set(patch)
          .where(and(eq(genApps.id, id), eq(genApps.tenantId, tenantId)))
          .returning()

        return success(updated)
      })
    },
  )

  server.post(
    '/:id/publish',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '发布生成应用',
        body: publishSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(publishSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权发布'))

        const spec = body.spec ?? genAppSpecSchema.parse(app.spec)

        // 发布硬门槛：自定义代码必须全部通过静态检查且已签名。标准 AppSpec 区块
        // 没有 code_blocks 行，天然通过；自定义代码未检查/失败时拒绝发布，
        // 避免“先发布、后扫描”把恶意或残缺代码带到公开页。
        const codeRows = await tx
          .select({
            blockId: genAppCodeBlocks.blockId,
            source: genAppCodeBlocks.source,
            manifest: genAppCodeBlocks.manifest,
            checkStatus: genAppCodeBlocks.checkStatus,
            signature: genAppCodeBlocks.signature,
          })
          .from(genAppCodeBlocks)
          .where(eq(genAppCodeBlocks.appId, id))
        const unsafeBlock = codeRows.find((row) => row.checkStatus !== 'passed' || !row.signature)
        if (unsafeBlock) {
          return reply
            .status(409)
            .send(
              error(409, `自定义代码区块「${unsafeBlock.blockId}」未通过检查或未签名，不能发布`),
            )
        }
        if (body.listed) {
          const listingIssue = await validateSquareListing(spec, codeRows)
          if (listingIssue)
            return reply.status(409).send(error(409, listingIssue, 'SQUARE_GATE_FAILED'))
        }

        const nextVersion = Math.max(app.version, app.publishedVersion) + 1
        await syncCollections(tx, tenantId, id, spec)

        const [version] = await tx
          .insert(genAppVersions)
          .values({
            tenantId,
            appId: id,
            version: nextVersion,
            spec: spec as unknown as Record<string, unknown>,
            createdBy: user.userId,
          })
          .returning()

        const [updated] = await tx
          .update(genApps)
          .set({
            spec: spec as unknown as Record<string, unknown>,
            publishedSpec: spec as unknown as Record<string, unknown>,
            status: 'published',
            version: nextVersion,
            publishedVersion: nextVersion,
            pageCount: spec.pages.length,
            collectionCount: spec.collections.length,
            aiConfig: spec.ai as unknown as Record<string, unknown>,
            listed: body.listed,
            category: body.category ?? app.category,
            tags: body.tags ?? app.tags,
            publishedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(and(eq(genApps.id, id), eq(genApps.tenantId, tenantId)))
          .returning()

        await tx
          .insert(genAppSquareMeta)
          .values({
            tenantId,
            appId: id,
            category: body.category ?? app.category,
            summary: spec.description ?? app.description,
            cover: spec.cover ?? app.cover,
            tags: body.tags ?? app.tags,
            listed: body.listed,
          })
          .onConflictDoUpdate({
            target: [genAppSquareMeta.appId],
            set: {
              category: body.category ?? app.category,
              summary: spec.description ?? app.description,
              cover: spec.cover ?? app.cover,
              tags: body.tags ?? app.tags,
              listed: body.listed,
              updatedAt: new Date(),
            },
          })

        await cleanupVersions(tx, id)
        return success({ app: updated, version })
      })
    },
  )

  server.delete(
    '/:id',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '移入回收站（保留 7 天）' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权删除'))
        const now = new Date()
        await tx
          .update(genApps)
          .set({ status: 'deleted', deletedAt: now, listed: false, updatedAt: now })
          .where(and(eq(genApps.id, id), eq(genApps.tenantId, tenantId)))
        await tx
          .update(genAppSquareMeta)
          .set({ listed: false, updatedAt: now })
          .where(eq(genAppSquareMeta.appId, id))
        return success({ id, deletedAt: now, recycleDays: 7 })
      })
    },
  )

  server.post(
    '/:id/restore',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '从回收站恢复' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const [app] = await tx
          .select()
          .from(genApps)
          .where(
            and(
              eq(genApps.id, id),
              eq(genApps.tenantId, tenantId),
              eq(genApps.ownerId, user.userId),
              isNotNull(genApps.deletedAt),
            ),
          )
          .limit(1)
        if (!app) return reply.status(404).send(error(404, '回收站中没有该应用'))
        const now = new Date()
        const [updated] = await tx
          .update(genApps)
          .set({
            status: app.publishedVersion > 0 ? 'published' : 'draft',
            deletedAt: null,
            updatedAt: now,
          })
          .where(and(eq(genApps.id, id), eq(genApps.tenantId, tenantId)))
          .returning()
        return success(updated)
      })
    },
  )

  server.get(
    '/trash',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '回收站列表' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      return withTenant(db, tenantId, async (tx) => {
        const items = await tx
          .select({
            id: genApps.id,
            name: genApps.name,
            deletedAt: genApps.deletedAt,
            cover: genApps.cover,
          })
          .from(genApps)
          .where(
            and(
              eq(genApps.tenantId, tenantId),
              eq(genApps.ownerId, user.userId),
              isNotNull(genApps.deletedAt),
            ),
          )
          .orderBy(desc(genApps.deletedAt))
        const now = Date.now()
        return success({
          items: items.map((item) => {
            const deletedAt = item.deletedAt as Date
            const purgeAt = new Date(deletedAt.getTime() + 7 * 24 * 60 * 60 * 1000)
            return {
              ...item,
              purgeAt: purgeAt.toISOString(),
              expired: purgeAt.getTime() <= now,
            }
          }),
        })
      })
    },
  )

  server.post(
    '/trash/purge',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '清理已过 7 天保留期的回收站应用' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      return withTenant(db, tenantId, async (tx) => {
        const deleted = await tx
          .delete(genApps)
          .where(
            and(
              eq(genApps.tenantId, tenantId),
              eq(genApps.ownerId, user.userId),
              eq(genApps.status, 'deleted'),
              isNotNull(genApps.deletedAt),
              lt(genApps.deletedAt, cutoff),
            ),
          )
          .returning({ id: genApps.id })
        return success({ purged: deleted.length })
      })
    },
  )

  server.post(
    '/:id/rollback',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '回滚到指定发布版本',
        body: rollbackSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(rollbackSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权回滚'))

        const [version] = await tx
          .select()
          .from(genAppVersions)
          .where(and(eq(genAppVersions.appId, id), eq(genAppVersions.version, body.version)))
          .limit(1)
        if (!version) return reply.status(404).send(error(404, '版本不存在'))

        const [updated] = await tx
          .update(genApps)
          .set({
            publishedSpec: version.spec,
            publishedVersion: version.version,
            status: 'published',
            updatedAt: new Date(),
          })
          .where(and(eq(genApps.id, id), eq(genApps.tenantId, tenantId)))
          .returning()

        return success(updated)
      })
    },
  )

  server.get(
    '/:id/versions',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '列出版本快照' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const versions = await tx
          .select({
            id: genAppVersions.id,
            version: genAppVersions.version,
            createdBy: genAppVersions.createdBy,
            createdAt: genAppVersions.createdAt,
          })
          .from(genAppVersions)
          .where(eq(genAppVersions.appId, id))
          .orderBy(desc(genAppVersions.version))
        return success(versions)
      })
    },
  )

  server.get(
    '/:id/collections',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '列出数据集合' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const collections = await tx
          .select()
          .from(genAppCollections)
          .where(eq(genAppCollections.appId, id))
        return success(collections)
      })
    },
  )

  server.post(
    '/:id/collections',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '创建数据集合',
        body: collectionCreateSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(collectionCreateSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权修改'))

        const [created] = await tx
          .insert(genAppCollections)
          .values({
            tenantId,
            appId: id,
            key: body.key,
            name: body.name,
            description: body.description,
            schema: body.schema,
            indexes: body.indexes,
            version: body.version,
          })
          .returning()

        return reply.status(201).send(success(created))
      })
    },
  )

  server.patch(
    '/:id/collections/:key',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '更新数据集合 schema',
        body: collectionPatchSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const key = (request.params as { key?: string }).key
      if (!key) return reply.status(400).send(error(400, '缺少集合 key'))
      const body = parseOrThrow(collectionPatchSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权修改'))

        const [updated] = await tx
          .update(genAppCollections)
          .set({
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.description !== undefined ? { description: body.description } : {}),
            ...(body.schema !== undefined ? { schema: body.schema } : {}),
            ...(body.indexes !== undefined ? { indexes: body.indexes } : {}),
            ...(body.version !== undefined ? { version: body.version } : {}),
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(genAppCollections.appId, id),
              eq(genAppCollections.tenantId, tenantId),
              eq(genAppCollections.key, key),
            ),
          )
          .returning()

        if (!updated) return reply.status(404).send(error(404, '集合不存在'))
        return success(updated)
      })
    },
  )

  server.get(
    '/:id/records',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '查询数据记录',
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const query = parseOrThrow(recordQuerySchema, request.query)

      return withTenant(db, tenantId, async (tx) => {
        const canManage = await canManageData(tx, id, tenantId, user.userId)
        const [app] = await tx
          .select({ id: genApps.id })
          .from(genApps)
          .where(eq(genApps.id, id))
          .limit(1)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))

        const where = [
          eq(genAppRecords.appId, id),
          eq(genAppRecords.tenantId, tenantId),
          query.status ? eq(genAppRecords.status, query.status) : undefined,
          query.collection
            ? sql`${genAppRecords.collectionId} = (
                SELECT id FROM gen_app_collections
                WHERE app_id = ${id} AND key = ${query.collection} LIMIT 1
              )`
            : undefined,
          !canManage ? eq(genAppRecords.submitterId, user.userId) : undefined,
        ].filter(Boolean)

        const [records, countRows] = await Promise.all([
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
          items: records,
          total: countRows[0]?.count ?? 0,
          page: query.page,
          pageSize: query.pageSize,
          canManage,
        })
      })
    },
  )

  server.patch(
    '/:id/records/:recordId',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '审核/更新记录状态',
        body: recordPatchSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const recordId = (request.params as { recordId?: string }).recordId
      if (!recordId) return reply.status(400).send(error(400, '缺少记录 ID'))
      const body = parseOrThrow(recordPatchSchema, request.body)
      if (body.status === 'rejected' && !body.reason?.trim()) {
        return reply.status(400).send(error(400, '驳回必须填写原因'))
      }

      return withTenant(db, tenantId, async (tx) => {
        const canManage = await canManageData(tx, id, tenantId, user.userId)
        if (!canManage) return reply.status(403).send(error(403, '无权审核该应用数据'))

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

        if (record.status === 'approved' && body.status !== 'rejected') {
          return reply.status(409).send(error(409, '已通过记录已锁定，只能驳回后重提'))
        }

        const [updated] = await tx
          .update(genAppRecords)
          .set({
            status: body.status,
            reviewReason: body.reason ?? null,
            reviewedBy: body.status === 'pending' ? null : user.userId,
            reviewedAt: body.status === 'pending' ? null : new Date(),
            updatedAt: new Date(),
          })
          .where(eq(genAppRecords.id, recordId))
          .returning()

        await tx.insert(genAppRecordEvents).values({
          tenantId,
          appId: id,
          recordId,
          actorId: user.userId,
          type: `review.${body.status}`,
          payload: { reason: body.reason ?? null, previousStatus: record.status },
        })

        const [app] = await tx
          .select({ name: genApps.name })
          .from(genApps)
          .where(eq(genApps.id, id))
          .limit(1)
        await notifyUsers(tx, {
          tenantId,
          appId: id,
          userIds: [record.submitterId],
          type: `review_${body.status}`,
          title:
            body.status === 'approved'
              ? `「${app?.name ?? '应用'}」审核通过`
              : `「${app?.name ?? '应用'}」审核被驳回`,
          body:
            body.status === 'rejected'
              ? `驳回原因：${body.reason ?? '未填写'}`
              : '你的提交已通过审核，记录已锁定。',
          resourceId: recordId,
        })

        return success(updated)
      })
    },
  )

  server.get(
    '/:id/jobs/:jobId',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '查询生成任务' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const jobId = (request.params as { jobId?: string }).jobId
      if (!jobId) return reply.status(400).send(error(400, '缺少任务 ID'))

      return withTenant(db, tenantId, async (tx) => {
        const app = await findReadableApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        const [job] = await tx
          .select()
          .from(genAppJobs)
          .where(
            and(
              eq(genAppJobs.id, jobId),
              eq(genAppJobs.appId, id),
              eq(genAppJobs.tenantId, tenantId),
            ),
          )
          .limit(1)
        if (!job) return reply.status(404).send(error(404, '任务不存在'))
        return success(job)
      })
    },
  )

  server.get(
    '/:id/permissions',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '列出项目协作者' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权查看'))
        const permissions = await tx
          .select()
          .from(genAppPermissions)
          .where(eq(genAppPermissions.appId, id))
        return success(permissions)
      })
    },
  )

  server.patch(
    '/:id/permissions',
    {
      schema: buildSchema({
        tags: ['生成式应用'],
        summary: '添加/修改项目协作者',
        body: permissionPatchSchema,
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const body = parseOrThrow(permissionPatchSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权修改'))

        const [permission] = await tx
          .insert(genAppPermissions)
          .values({ tenantId, appId: id, userId: body.userId, role: body.role })
          .onConflictDoUpdate({
            target: [genAppPermissions.appId, genAppPermissions.userId],
            set: { role: body.role, updatedAt: new Date() },
          })
          .returning()

        return success(permission)
      })
    },
  )

  server.delete(
    '/:id/permissions/:userId',
    { schema: buildSchema({ tags: ['生成式应用'], summary: '移除项目协作者' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = requireTenant(request)
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { id } = parseOrThrow(idParamSchema, request.params)
      const userId = (request.params as { userId?: string }).userId
      if (!userId) return reply.status(400).send(error(400, '缺少用户 ID'))

      return withTenant(db, tenantId, async (tx) => {
        const app = await findOwnedApp(tx, id, tenantId, user.userId)
        if (!app) return reply.status(404).send(error(404, '应用不存在或无权修改'))
        await tx
          .delete(genAppPermissions)
          .where(and(eq(genAppPermissions.appId, id), eq(genAppPermissions.userId, userId)))
        return success({ removed: true })
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
