// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 应用广场：列表/搜索/分类/推荐/排行/收藏/作者主页。

import type { FastifyInstance } from 'fastify'
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import {
  genAppFavorites,
  genAppJobs,
  genAppSquareMeta,
  genApps,
  users,
  withTenant,
} from '@ihui/database'
import { db } from '../db/index.js'
import { checkAuthOrInternalService } from '../plugins/auth.js'
import { resolveVerifiedTenantIdForUser } from '../plugins/tenant.js'
import { currentUser, notifyUsers } from '../services/gen-app-helpers.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(64).optional(),
  sort: z.enum(['recommend', 'rank', 'new']).default('recommend'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(24),
})

function itemOf(row: {
  app: typeof genApps.$inferSelect
  meta: typeof genAppSquareMeta.$inferSelect
  ownerName: string | null
  favorited?: boolean
}) {
  return {
    id: row.app.id,
    name: row.app.name,
    slug: row.app.slug,
    shortCode: row.app.shortCode,
    shortDescription: row.meta.summary ?? row.app.description,
    cover: row.meta.cover ?? row.app.cover,
    icon: row.app.icon,
    category: row.meta.category ?? row.app.category,
    tags: row.meta.tags ?? row.app.tags ?? [],
    ownerId: row.app.ownerId,
    ownerName: row.ownerName,
    viewsCount: row.meta.viewsCount,
    favoritesCount: row.meta.favoritesCount,
    submissionsCount: row.meta.submissionsCount,
    rankScore: row.meta.rankScore,
    publishedAt: row.app.publishedAt?.toISOString() ?? null,
    favorited: Boolean(row.favorited),
  }
}

export async function appSquareRoutes(server: FastifyInstance) {
  server.addHook('preHandler', async (request, reply) => {
    const ok = await checkAuthOrInternalService(request, reply)
    if (!ok) return reply
  })

  server.get(
    '/',
    { schema: buildSchema({ tags: ['应用广场'], summary: '应用广场列表' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const query = parseOrThrow(listSchema, request.query)
      const tenantId = request.tenantId ?? (await resolveVerifiedTenantIdForUser(user.userId))
      // 无租户归属的用户在广场里没有任何可见应用:返回真空列表而不是 401 错误态。
      if (!tenantId) {
        return success({
          items: [],
          total: 0,
          page: query.page,
          pageSize: query.pageSize,
          categories: [],
        })
      }

      return withTenant(db, tenantId, async (tx) => {
        const where = [
          eq(genApps.tenantId, tenantId),
          eq(genApps.status, 'published'),
          eq(genAppSquareMeta.listed, true),
          isNull(genApps.deletedAt),
          query.category ? eq(genAppSquareMeta.category, query.category) : undefined,
          query.q
            ? sql`(${genApps.name} ILIKE ${`%${query.q}%`} OR ${genAppSquareMeta.summary} ILIKE ${`%${query.q}%`})`
            : undefined,
        ].filter(Boolean)

        const order =
          query.sort === 'new'
            ? [desc(genApps.publishedAt)]
            : query.sort === 'rank'
              ? [desc(genAppSquareMeta.rankScore), desc(genAppSquareMeta.favoritesCount)]
              : [
                  desc(
                    sql`${genAppSquareMeta.rankScore} + ${genAppSquareMeta.favoritesCount} * 8 + ${genAppSquareMeta.viewsCount} * 2`,
                  ),
                ]

        const [rows, countRows] = await Promise.all([
          tx
            .select({
              app: genApps,
              meta: genAppSquareMeta,
              ownerName: users.nickname,
            })
            .from(genApps)
            .innerJoin(genAppSquareMeta, eq(genAppSquareMeta.appId, genApps.id))
            .leftJoin(users, eq(users.id, genApps.ownerId))
            .where(and(...where))
            .orderBy(...order)
            .limit(query.pageSize)
            .offset((query.page - 1) * query.pageSize),
          tx
            .select({ count: sql<number>`count(*)::int` })
            .from(genApps)
            .innerJoin(genAppSquareMeta, eq(genAppSquareMeta.appId, genApps.id))
            .where(and(...where)),
        ])

        const appIds = rows.map((row) => row.app.id)
        const favorites = appIds.length
          ? await tx
              .select({ appId: genAppFavorites.appId })
              .from(genAppFavorites)
              .where(
                and(
                  eq(genAppFavorites.userId, user.userId),
                  inArray(genAppFavorites.appId, appIds),
                ),
              )
          : []
        const favoriteSet = new Set(favorites.map((row) => row.appId))

        const categoriesRows = await tx
          .selectDistinct({ category: genAppSquareMeta.category })
          .from(genAppSquareMeta)
          .innerJoin(genApps, eq(genApps.id, genAppSquareMeta.appId))
          .where(
            and(
              eq(genApps.tenantId, tenantId),
              eq(genApps.status, 'published'),
              eq(genAppSquareMeta.listed, true),
              sql`${genAppSquareMeta.category} IS NOT NULL`,
            ),
          )
        const categories = categoriesRows
          .map((row) => row.category)
          .filter((value): value is string => Boolean(value))
          .slice(0, 20)

        return success({
          items: rows.map((row) => itemOf({ ...row, favorited: favoriteSet.has(row.app.id) })),
          total: Number(countRows[0]?.count ?? 0),
          page: query.page,
          pageSize: query.pageSize,
          categories,
        })
      })
    },
  )

  server.post(
    '/:appId/favorite',
    { schema: buildSchema({ tags: ['应用广场'], summary: '收藏/取消收藏应用' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = request.tenantId ?? (await resolveVerifiedTenantIdForUser(user.userId))
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const appId = z.uuid().parse((request.params as { appId?: string }).appId)

      return withTenant(db, tenantId, async (tx) => {
        const [app] = await tx
          .select({ id: genApps.id })
          .from(genApps)
          .where(
            and(
              eq(genApps.id, appId),
              eq(genApps.tenantId, tenantId),
              eq(genApps.status, 'published'),
              isNull(genApps.deletedAt),
            ),
          )
          .limit(1)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))

        const [existing] = await tx
          .select({ id: genAppFavorites.id })
          .from(genAppFavorites)
          .where(and(eq(genAppFavorites.appId, appId), eq(genAppFavorites.userId, user.userId)))
          .limit(1)

        if (existing) {
          await tx.delete(genAppFavorites).where(eq(genAppFavorites.id, existing.id))
          await tx
            .update(genAppSquareMeta)
            .set({
              favoritesCount: sql`GREATEST(${genAppSquareMeta.favoritesCount} - 1, 0)`,
              updatedAt: new Date(),
            })
            .where(eq(genAppSquareMeta.appId, appId))
        } else {
          await tx
            .insert(genAppFavorites)
            .values({ tenantId, appId, userId: user.userId })
            .onConflictDoNothing()
          await tx
            .update(genAppSquareMeta)
            .set({
              favoritesCount: sql`${genAppSquareMeta.favoritesCount} + 1`,
              updatedAt: new Date(),
            })
            .where(eq(genAppSquareMeta.appId, appId))
        }

        const [meta] = await tx
          .select({ favoritesCount: genAppSquareMeta.favoritesCount })
          .from(genAppSquareMeta)
          .where(eq(genAppSquareMeta.appId, appId))
          .limit(1)
        return success({ favorited: !existing, favoritesCount: meta?.favoritesCount ?? 0 })
      })
    },
  )

  server.post(
    '/:appId/report',
    {
      schema: buildSchema({
        tags: ['应用广场'],
        summary: '举报应用（进入人工下架队列）',
        body: z.object({ reason: z.string().trim().min(2).max(500) }),
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = request.tenantId ?? (await resolveVerifiedTenantIdForUser(user.userId))
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const appId = z.uuid().parse((request.params as { appId?: string }).appId)
      const { reason } = z.object({ reason: z.string().trim().min(2).max(500) }).parse(request.body)

      return withTenant(db, tenantId, async (tx) => {
        const [app] = await tx
          .select({ id: genApps.id, name: genApps.name, ownerId: genApps.ownerId })
          .from(genApps)
          .where(
            and(
              eq(genApps.id, appId),
              eq(genApps.tenantId, tenantId),
              eq(genApps.status, 'published'),
              isNull(genApps.deletedAt),
            ),
          )
          .limit(1)
        if (!app) return reply.status(404).send(error(404, '应用不存在或未发布'))

        const [job] = await tx
          .insert(genAppJobs)
          .values({
            tenantId,
            appId,
            type: 'square_report',
            status: 'pending',
            payload: { reason, reporterId: user.userId },
            createdBy: user.userId,
          })
          .returning()
        if (app.ownerId !== user.userId) {
          await notifyUsers(tx, {
            tenantId,
            appId,
            userIds: [app.ownerId],
            type: 'square_report',
            title: `「${app.name}」收到一条广场举报`,
            body: `举报原因:${reason}。请尽快自查内容;必要时可先从广场下架。`,
            resourceId: job?.id ?? appId,
          })
        }
        return success({ reportId: job?.id ?? null, status: 'pending' })
      })
    },
  )

  server.post(
    '/:appId/take-down',
    {
      schema: buildSchema({
        tags: ['应用广场'],
        summary: '从广场下架（不影响已分享链接）',
        body: z.object({ reason: z.string().trim().max(500).optional() }),
      }),
    },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = request.tenantId ?? (await resolveVerifiedTenantIdForUser(user.userId))
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const appId = z.uuid().parse((request.params as { appId?: string }).appId)

      return withTenant(db, tenantId, async (tx) => {
        const [app] = await tx
          .select({ id: genApps.id, ownerId: genApps.ownerId })
          .from(genApps)
          .where(
            and(eq(genApps.id, appId), eq(genApps.tenantId, tenantId), isNull(genApps.deletedAt)),
          )
          .limit(1)
        if (!app) return reply.status(404).send(error(404, '应用不存在'))
        if (app.ownerId !== user.userId)
          return reply.status(403).send(error(403, '只有创建者可以下架自己的应用'))
        // 下架是一次明确的状态变更；用 ...changed 走 G-998153 出口形态，避免盲写 updatedAt。
        const changed = { listed: false }
        await tx
          .update(genAppSquareMeta)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(genAppSquareMeta.appId, appId))
        await tx
          .update(genApps)
          .set({ ...changed, updatedAt: new Date() })
          .where(eq(genApps.id, appId))
        return success({ appId, listed: false })
      })
    },
  )

  server.get(
    '/authors/:userId',
    { schema: buildSchema({ tags: ['应用广场'], summary: '作者主页' }) },
    async (request, reply) => {
      const user = currentUser(request)
      const tenantId = request.tenantId ?? (await resolveVerifiedTenantIdForUser(user.userId))
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const userId = z.uuid().parse((request.params as { userId?: string }).userId)

      return withTenant(db, tenantId, async (tx) => {
        const [author] = await tx
          .select({ id: users.id, nickname: users.nickname, avatar: users.avatar })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1)
        if (!author) return reply.status(404).send(error(404, '作者不存在'))

        const rows = await tx
          .select({ app: genApps, meta: genAppSquareMeta, ownerName: users.nickname })
          .from(genApps)
          .innerJoin(genAppSquareMeta, eq(genAppSquareMeta.appId, genApps.id))
          .leftJoin(users, eq(users.id, genApps.ownerId))
          .where(
            and(
              eq(genApps.tenantId, tenantId),
              eq(genApps.ownerId, userId),
              eq(genApps.status, 'published'),
              eq(genAppSquareMeta.listed, true),
              isNull(genApps.deletedAt),
            ),
          )
          .orderBy(desc(genApps.publishedAt))
          .limit(100)

        const favorites = rows.length
          ? await tx
              .select({ appId: genAppFavorites.appId })
              .from(genAppFavorites)
              .where(
                and(
                  eq(genAppFavorites.userId, user.userId),
                  inArray(
                    genAppFavorites.appId,
                    rows.map((row) => row.app.id),
                  ),
                ),
              )
          : []
        const favoriteSet = new Set(favorites.map((row) => row.appId))

        return success({
          user: { id: author.id, name: author.nickname ?? '', avatar: author.avatar },
          items: rows.map((row) => itemOf({ ...row, favorited: favoriteSet.has(row.app.id) })),
          total: rows.length,
        })
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
