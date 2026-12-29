// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 知识库 Wiki 路由（2026-12-29 第一刀：空间 + 树形页面 CRUD）。
 *
 * 挂载前缀：/api/wiki
 * - GET    /spaces                     我可见的知识库（我创建的 + public）
 * - POST   /spaces                     新建知识库
 * - DELETE /spaces/:spaceId            软删知识库（仅创建者）
 * - GET    /spaces/:spaceId/pages      页面平铺列表 + 树
 * - POST   /spaces/:spaceId/pages      新建页面（可带 parentId）
 * - GET    /pages/:pageId              页面详情
 * - PUT    /pages/:pageId              更新标题/正文/父页面
 * - DELETE /pages/:pageId              软删页面（级联软删子孙页面）
 *
 * 鉴权：全部走登录态；读＝创建者或 public 空间，写＝仅创建者。
 */

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { and, asc, desc, eq, inArray, isNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { WIKI_VISIBILITIES, wikiPages, wikiSpaces } from '@ihui/database'
import { authenticate } from '../plugins/auth.js'
import { parseOrThrow, success, error } from '../utils/response.js'
import { buildWikiTree, collectWikiDescendantIds } from '../services/wiki-service.js'

/** 登录校验(authenticate 失败 → 401;成功后 request.userId 可用) */
async function requireLogin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await authenticate(request)
  } catch (e) {
    const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
    return reply.status(statusCode).send(error(statusCode, '请先登录'))
  }
}

const spaceIdParamSchema = z.object({ spaceId: z.uuid({ error: '无效的知识库 ID' }) })
const pageIdParamSchema = z.object({ pageId: z.uuid({ error: '无效的页面 ID' }) })

const createSpaceSchema = z.object({
  name: z.string().trim().min(1, '知识库名称不能为空').max(128),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(WIKI_VISIBILITIES).optional(),
})

const createPageSchema = z.object({
  title: z.string().trim().min(1, '页面标题不能为空').max(255),
  parentId: z.uuid({ error: '无效的父页面 ID' }).nullish(),
  content: z.string().max(200_000).optional(),
})

const updatePageSchema = z.object({
  title: z.string().trim().min(1, '页面标题不能为空').max(255).optional(),
  content: z.string().max(200_000).optional(),
  parentId: z.uuid({ error: '无效的父页面 ID' }).nullish(),
})

async function findVisibleSpace(spaceId: string, userId: string) {
  const rows = await db
    .select()
    .from(wikiSpaces)
    .where(and(eq(wikiSpaces.id, spaceId), isNull(wikiSpaces.deletedAt)))
    .limit(1)
  const space = rows[0]
  if (!space) return null
  if (space.ownerId !== userId && space.visibility !== 'public') return null
  return space
}

async function findActivePage(pageId: string) {
  const rows = await db
    .select()
    .from(wikiPages)
    .where(and(eq(wikiPages.id, pageId), isNull(wikiPages.deletedAt)))
    .limit(1)
  return rows[0] ?? null
}

export const wikiRoutes: FastifyPluginAsync = async (app) => {
  // GET /spaces — 我可见的知识库（我创建的 + public）
  app.get('/spaces', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const rows = await db
      .select()
      .from(wikiSpaces)
      .where(
        and(
          isNull(wikiSpaces.deletedAt),
          or(eq(wikiSpaces.ownerId, userId), eq(wikiSpaces.visibility, 'public')),
        ),
      )
      .orderBy(desc(wikiSpaces.updatedAt))
    return reply.send(success({ spaces: rows }))
  })

  // POST /spaces — 新建知识库
  app.post('/spaces', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const body = parseOrThrow(createSpaceSchema, request.body)
    const inserted = await db
      .insert(wikiSpaces)
      .values({
        name: body.name,
        description: body.description ?? null,
        ownerId: userId,
        visibility: body.visibility ?? 'private',
      })
      .returning()
    return reply.status(201).send(success({ space: inserted[0] }))
  })

  // DELETE /spaces/:spaceId — 软删知识库（仅创建者）
  app.delete('/spaces/:spaceId', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { spaceId } = parseOrThrow(spaceIdParamSchema, request.params)
    const rows = await db
      .select()
      .from(wikiSpaces)
      .where(and(eq(wikiSpaces.id, spaceId), isNull(wikiSpaces.deletedAt)))
      .limit(1)
    const space = rows[0]
    if (!space) return reply.status(404).send(error(404, '知识库不存在'))
    if (space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以删除知识库'))
    }
    const now = new Date()
    await db
      .update(wikiSpaces)
      .set({ deletedAt: now, updatedAt: now })
      .where(eq(wikiSpaces.id, spaceId))
    return reply.send(success({ deleted: true }))
  })

  // GET /spaces/:spaceId/pages — 页面平铺列表 + 树
  app.get('/spaces/:spaceId/pages', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { spaceId } = parseOrThrow(spaceIdParamSchema, request.params)
    const space = await findVisibleSpace(spaceId, userId)
    if (!space) return reply.status(404).send(error(404, '知识库不存在'))
    const rows = await db
      .select({
        id: wikiPages.id,
        parentId: wikiPages.parentId,
        title: wikiPages.title,
        sortOrder: wikiPages.sortOrder,
        createdAt: wikiPages.createdAt,
        updatedAt: wikiPages.updatedAt,
      })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, spaceId), isNull(wikiPages.deletedAt)))
      .orderBy(asc(wikiPages.sortOrder), asc(wikiPages.createdAt))
    const tree = buildWikiTree(
      rows.map((row) => ({
        id: row.id,
        parentId: row.parentId,
        title: row.title,
        sortOrder: row.sortOrder,
      })),
    )
    return reply.send(success({ space, pages: rows, tree }))
  })

  // POST /spaces/:spaceId/pages — 新建页面
  app.post('/spaces/:spaceId/pages', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { spaceId } = parseOrThrow(spaceIdParamSchema, request.params)
    const space = await findVisibleSpace(spaceId, userId)
    if (!space) return reply.status(404).send(error(404, '知识库不存在'))
    if (space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以在知识库中新建页面'))
    }
    const body = parseOrThrow(createPageSchema, request.body)
    const parentId = body.parentId ?? null
    if (parentId) {
      const parent = await db
        .select({ id: wikiPages.id })
        .from(wikiPages)
        .where(
          and(
            eq(wikiPages.id, parentId),
            eq(wikiPages.spaceId, spaceId),
            isNull(wikiPages.deletedAt),
          ),
        )
        .limit(1)
      if (!parent[0]) return reply.status(400).send(error(400, '父页面不存在'))
    }
    const siblings = await db
      .select({ sortOrder: wikiPages.sortOrder })
      .from(wikiPages)
      .where(
        and(
          eq(wikiPages.spaceId, spaceId),
          isNull(wikiPages.deletedAt),
          parentId ? eq(wikiPages.parentId, parentId) : isNull(wikiPages.parentId),
        ),
      )
    const maxSort = siblings.reduce((max, item) => Math.max(max, item.sortOrder), -1)
    const inserted = await db
      .insert(wikiPages)
      .values({
        spaceId,
        parentId,
        title: body.title,
        content: body.content ?? '',
        sortOrder: maxSort + 1,
        createdBy: userId,
        updatedBy: userId,
      })
      .returning()
    return reply.status(201).send(success({ page: inserted[0] }))
  })

  // GET /pages/:pageId — 页面详情
  app.get('/pages/:pageId', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { pageId } = parseOrThrow(pageIdParamSchema, request.params)
    const page = await findActivePage(pageId)
    if (!page) return reply.status(404).send(error(404, '页面不存在'))
    const space = await findVisibleSpace(page.spaceId, userId)
    if (!space) return reply.status(404).send(error(404, '页面不存在'))
    return reply.send(success({ page, space }))
  })

  // PUT /pages/:pageId — 更新标题/正文/父页面（仅创建者）
  app.put('/pages/:pageId', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { pageId } = parseOrThrow(pageIdParamSchema, request.params)
    const page = await findActivePage(pageId)
    if (!page) return reply.status(404).send(error(404, '页面不存在'))
    const spaceRows = await db
      .select()
      .from(wikiSpaces)
      .where(and(eq(wikiSpaces.id, page.spaceId), isNull(wikiSpaces.deletedAt)))
      .limit(1)
    const space = spaceRows[0]
    if (!space || space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以编辑页面'))
    }
    const body = parseOrThrow(updatePageSchema, request.body)
    const patch: Record<string, unknown> = { updatedBy: userId, updatedAt: new Date() }
    if (body.title !== undefined) patch.title = body.title
    if (body.content !== undefined) patch.content = body.content
    if (body.parentId !== undefined) {
      const nextParentId = body.parentId ?? null
      if (nextParentId === pageId) {
        return reply.status(400).send(error(400, '不能把页面挂到自己下面'))
      }
      if (nextParentId) {
        const parent = await db
          .select({ id: wikiPages.id })
          .from(wikiPages)
          .where(
            and(
              eq(wikiPages.id, nextParentId),
              eq(wikiPages.spaceId, page.spaceId),
              isNull(wikiPages.deletedAt),
            ),
          )
          .limit(1)
        if (!parent[0]) return reply.status(400).send(error(400, '父页面不存在'))
      }
      patch.parentId = nextParentId
    }
    const updated = await db
      .update(wikiPages)
      .set(patch)
      .where(eq(wikiPages.id, pageId))
      .returning()
    return reply.send(success({ page: updated[0] }))
  })

  // DELETE /pages/:pageId — 软删页面（级联软删子孙页面，仅创建者）
  app.delete('/pages/:pageId', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { pageId } = parseOrThrow(pageIdParamSchema, request.params)
    const page = await findActivePage(pageId)
    if (!page) return reply.status(404).send(error(404, '页面不存在'))
    const spaceRows = await db
      .select()
      .from(wikiSpaces)
      .where(and(eq(wikiSpaces.id, page.spaceId), isNull(wikiSpaces.deletedAt)))
      .limit(1)
    const space = spaceRows[0]
    if (!space || space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以删除页面'))
    }
    const siblings = await db
      .select({ id: wikiPages.id, parentId: wikiPages.parentId })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, page.spaceId), isNull(wikiPages.deletedAt)))
    const ids = [pageId, ...collectWikiDescendantIds(siblings, pageId)]
    const now = new Date()
    await db
      .update(wikiPages)
      .set({ deletedAt: now, updatedAt: now })
      .where(inArray(wikiPages.id, ids))
    return reply.send(success({ deleted: ids.length }))
  })
}