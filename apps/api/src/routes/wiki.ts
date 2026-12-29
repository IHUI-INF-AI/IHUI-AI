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
 * - DELETE /spaces/:spaceId/trash      清空回收站（硬删已软删页面及历史版本，仅创建者）
 * - GET    /spaces/:spaceId/pages      页面平铺列表 + 树
 * - POST   /spaces/:spaceId/pages      新建页面（可带 parentId）
 * - GET    /pages/:pageId              页面详情
 * - PUT    /pages/:pageId              更新标题/正文/父页面
 * - DELETE /pages/:pageId              软删页面（级联软删子孙页面）
 *
 * 鉴权：全部走登录态；读＝创建者或 public 空间，写＝仅创建者。
 */

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { and, asc, desc, eq, inArray, isNotNull, isNull, or } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import { WIKI_VISIBILITIES, wikiPageVersions, wikiPages, wikiSpaces } from '@ihui/database'
import { authenticate } from '../plugins/auth.js'
import { parseOrThrow, success, error } from '../utils/response.js'
import {
  buildWikiTree,
  buildWikiCopyTree,
  collectWikiDescendantIds,
  isWikiDescendant,
  canReadWikiPage,
  summarizeWikiSpace,
  WIKI_HOME_TEMPLATE_KEYS,
  WIKI_HOME_TEMPLATES,
  WIKI_PAGE_VISIBILITIES,
  type WikiCopyNode,
  type WikiHomeTemplatePage,
} from '../services/wiki-service.js'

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
const versionIdParamSchema = z.object({
  pageId: z.uuid({ error: '无效的页面 ID' }),
  versionId: z.uuid({ error: '无效的版本 ID' }),
})

const createSpaceSchema = z.object({
  name: z.string().trim().min(1, '知识库名称不能为空').max(128),
  description: z.string().trim().max(500).optional(),
  visibility: z.enum(WIKI_VISIBILITIES).optional(),
  template: z.enum(WIKI_HOME_TEMPLATE_KEYS).optional(),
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
  visibility: z.enum(WIKI_PAGE_VISIBILITIES).optional(),
})

const updateSpaceSchema = z.object({
  name: z.string().trim().min(1, '知识库名称不能为空').max(128).optional(),
  description: z.string().trim().max(500).nullish(),
  visibility: z.enum(WIKI_VISIBILITIES).optional(),
})

const movePageSchema = z.object({
  parentId: z.uuid({ error: '无效的父页面 ID' }).nullish(),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
})

const copyPageSchema = z.object({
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
    const space = inserted[0]!
    const templateKey = body.template && body.template !== 'blank' ? body.template : null
    if (templateKey) {
      const template = WIKI_HOME_TEMPLATES[templateKey]
      const createTemplatePages = async (
        items: ReadonlyArray<WikiHomeTemplatePage>,
        parentId: string | null,
      ): Promise<void> => {
        let sort = 0
        for (const item of items) {
          const rows = await db
            .insert(wikiPages)
            .values({
              spaceId: space.id,
              parentId,
              title: item.title,
              content: item.content,
              sortOrder: sort,
              createdBy: userId,
              updatedBy: userId,
            })
            .returning({ id: wikiPages.id })
          sort += 1
          if (item.children?.length && rows[0]) {
            await createTemplatePages(item.children, rows[0].id)
          }
        }
      }
      await createTemplatePages(template.pages, null)
    }
    return reply.status(201).send(success({ space }))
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

  // GET /pages/:pageId — 页面详情（页面级权限：private 仅创建者，public 登录可见，inherit 随知识库）
  app.get('/pages/:pageId', { preHandler: requireLogin }, async (request, reply) => {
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
    if (!space || !canReadWikiPage(page, space, userId)) {
      return reply.status(404).send(error(404, '页面不存在'))
    }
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
    const titleChanged = body.title !== undefined && body.title !== page.title
    const contentChanged = body.content !== undefined && body.content !== page.content
    if (titleChanged || contentChanged) {
      await db.insert(wikiPageVersions).values({
        pageId: page.id,
        spaceId: page.spaceId,
        title: page.title,
        content: page.content,
        editedBy: userId,
      })
    }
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

  // PATCH /spaces/:spaceId — 更新知识库名称/描述/可见性（仅创建者）
  app.patch('/spaces/:spaceId', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { spaceId } = parseOrThrow(spaceIdParamSchema, request.params)
    const space = await findVisibleSpace(spaceId, userId)
    if (!space) return reply.status(404).send(error(404, '知识库不存在'))
    if (space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以修改知识库'))
    }
    const body = parseOrThrow(updateSpaceSchema, request.body)
    const patch: Record<string, unknown> = { updatedAt: new Date() }
    if (body.name !== undefined) patch.name = body.name
    if (body.description !== undefined) patch.description = body.description ?? null
    if (body.visibility !== undefined) patch.visibility = body.visibility
    const updated = await db
      .update(wikiSpaces)
      .set(patch)
      .where(eq(wikiSpaces.id, spaceId))
      .returning()
    return reply.send(success({ space: updated[0] }))
  })

  // POST /pages/:pageId/move — 移动页面到指定父页面并调整同级顺序（仅创建者）
  app.post('/pages/:pageId/move', { preHandler: requireLogin }, async (request, reply) => {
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
      return reply.status(403).send(error(403, '只有创建者可以移动页面'))
    }
    const body = parseOrThrow(movePageSchema, request.body)
    const nextParentId = body.parentId ?? null
    if (nextParentId === pageId) {
      return reply.status(400).send(error(400, '不能把页面挂到自己下面'))
    }
    const allPages = await db
      .select({ id: wikiPages.id, parentId: wikiPages.parentId })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, page.spaceId), isNull(wikiPages.deletedAt)))
    if (nextParentId) {
      if (!allPages.some((item) => item.id === nextParentId)) {
        return reply.status(400).send(error(400, '父页面不存在'))
      }
      if (isWikiDescendant(allPages, pageId, nextParentId)) {
        return reply.status(400).send(error(400, '不能移动到自己的子页面下'))
      }
    }
    const siblings = allPages.filter(
      (item) => item.id !== pageId && (item.parentId ?? null) === nextParentId,
    )
    const orderedIds = siblings.map((item) => item.id)
    const insertAt =
      typeof body.sortOrder === 'number'
        ? Math.max(0, Math.min(orderedIds.length, Math.floor(body.sortOrder)))
        : orderedIds.length
    orderedIds.splice(insertAt, 0, pageId)
    const now = new Date()
    for (let index = 0; index < orderedIds.length; index += 1) {
      const id = orderedIds[index] as string
      if (id === pageId) {
        await db
          .update(wikiPages)
          .set({ parentId: nextParentId, sortOrder: index, updatedBy: userId, updatedAt: now })
          .where(eq(wikiPages.id, pageId))
      } else {
        await db.update(wikiPages).set({ sortOrder: index }).where(eq(wikiPages.id, id))
      }
    }
    return reply.send(success({ moved: true, parentId: nextParentId, sortOrder: insertAt }))
  })

  // GET /spaces/:spaceId/overview — 知识库数据概览（页面数/根页面/最大层级/正文总字数）
  app.get('/spaces/:spaceId/overview', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { spaceId } = parseOrThrow(spaceIdParamSchema, request.params)
    const space = await findVisibleSpace(spaceId, userId)
    if (!space) return reply.status(404).send(error(404, '知识库不存在'))
    const rows = await db
      .select({ id: wikiPages.id, parentId: wikiPages.parentId, content: wikiPages.content })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, spaceId), isNull(wikiPages.deletedAt)))
    const overview = summarizeWikiSpace(rows)
    return reply.send(success({ overview }))
  })

  // POST /pages/:pageId/copy — 复制页面（含子页面，副本追加到目标同级末尾；仅创建者）
  app.post('/pages/:pageId/copy', { preHandler: requireLogin }, async (request, reply) => {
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
      return reply.status(403).send(error(403, '只有创建者可以复制页面'))
    }
    const body = parseOrThrow(copyPageSchema, request.body ?? {})
    const allPages = await db
      .select({
        id: wikiPages.id,
        parentId: wikiPages.parentId,
        title: wikiPages.title,
        content: wikiPages.content,
        sortOrder: wikiPages.sortOrder,
      })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, page.spaceId), isNull(wikiPages.deletedAt)))
    const copyTree = buildWikiCopyTree(allPages, pageId)
    if (!copyTree) return reply.status(404).send(error(404, '页面不存在'))
    const targetParentId =
      body.parentId === undefined ? (page.parentId ?? null) : (body.parentId ?? null)
    if (targetParentId) {
      if (!allPages.some((item) => item.id === targetParentId)) {
        return reply.status(400).send(error(400, '父页面不存在'))
      }
      if (targetParentId === pageId || isWikiDescendant(allPages, pageId, targetParentId)) {
        return reply.status(400).send(error(400, '不能复制到自己的子页面下'))
      }
    }
    const rootSortOrder =
      allPages
        .filter((item) => (item.parentId ?? null) === targetParentId)
        .reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1
    let copiedCount = 0
    const insertCopy = async (
      node: WikiCopyNode,
      parentId: string | null,
      sortOrder: number,
    ): Promise<{ id: string }> => {
      const inserted = await db
        .insert(wikiPages)
        .values({
          spaceId: page.spaceId,
          parentId,
          title: node.title,
          content: node.content,
          sortOrder,
          createdBy: userId,
          updatedBy: userId,
        })
        .returning({ id: wikiPages.id })
      copiedCount += 1
      const newId = inserted[0]!.id
      for (let index = 0; index < node.children.length; index += 1) {
        await insertCopy(node.children[index]!, newId, index)
      }
      return inserted[0]!
    }
    const rootInserted = await insertCopy(copyTree, targetParentId, rootSortOrder)
    const copiedPage = await findActivePage(rootInserted.id)
    return reply.status(201).send(success({ page: copiedPage, copied: copiedCount }))
  })

  // GET /spaces/:spaceId/trash — 回收站（已软删页面）
  app.get('/spaces/:spaceId/trash', { preHandler: requireLogin }, async (request, reply) => {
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
        deletedAt: wikiPages.deletedAt,
      })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, spaceId), isNotNull(wikiPages.deletedAt)))
      .orderBy(desc(wikiPages.deletedAt))
    return reply.send(success({ pages: rows }))
  })

  // DELETE /spaces/:spaceId/trash — 清空回收站（硬删已软删页面及其历史版本，仅创建者）
  app.delete('/spaces/:spaceId/trash', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { spaceId } = parseOrThrow(spaceIdParamSchema, request.params)
    const spaceRows = await db
      .select()
      .from(wikiSpaces)
      .where(and(eq(wikiSpaces.id, spaceId), isNull(wikiSpaces.deletedAt)))
      .limit(1)
    const space = spaceRows[0]
    if (!space) return reply.status(404).send(error(404, '知识库不存在'))
    if (space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以清空回收站'))
    }
    const trashedRows = await db
      .select({ id: wikiPages.id })
      .from(wikiPages)
      .where(and(eq(wikiPages.spaceId, spaceId), isNotNull(wikiPages.deletedAt)))
    const trashedIds = trashedRows.map((row) => row.id)
    if (trashedIds.length === 0) return reply.send(success({ deleted: 0 }))
    await db.delete(wikiPageVersions).where(inArray(wikiPageVersions.pageId, trashedIds))
    await db
      .delete(wikiPages)
      .where(and(eq(wikiPages.spaceId, spaceId), isNotNull(wikiPages.deletedAt)))
    return reply.send(success({ deleted: trashedIds.length }))
  })

  // POST /pages/:pageId/restore — 从回收站恢复页面（父页面不存在时挂回根）
  app.post('/pages/:pageId/restore', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { pageId } = parseOrThrow(pageIdParamSchema, request.params)
    const rows = await db.select().from(wikiPages).where(eq(wikiPages.id, pageId)).limit(1)
    const page = rows[0]
    if (!page || !page.deletedAt)
      return reply.status(404).send(error(404, '页面不存在或不在回收站'))
    const spaceRows = await db
      .select()
      .from(wikiSpaces)
      .where(and(eq(wikiSpaces.id, page.spaceId), isNull(wikiSpaces.deletedAt)))
      .limit(1)
    const space = spaceRows[0]
    if (!space || space.ownerId !== userId) {
      return reply.status(403).send(error(403, '只有创建者可以恢复页面'))
    }
    let nextParentId = page.parentId ?? null
    if (nextParentId) {
      const parentRows = await db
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
      if (!parentRows[0]) nextParentId = null
    }
    const restored = await db
      .update(wikiPages)
      .set({ deletedAt: null, parentId: nextParentId, updatedBy: userId, updatedAt: new Date() })
      .where(eq(wikiPages.id, pageId))
      .returning()
    return reply.send(success({ page: restored[0] }))
  })

  // GET /pages/:pageId/versions — 页面历史版本列表（最近 50 条，不含正文）
  app.get('/pages/:pageId/versions', { preHandler: requireLogin }, async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const { pageId } = parseOrThrow(pageIdParamSchema, request.params)
    const page = await findActivePage(pageId)
    if (!page) return reply.status(404).send(error(404, '页面不存在'))
    const space = await findVisibleSpace(page.spaceId, userId)
    if (!space) return reply.status(404).send(error(404, '页面不存在'))
    const rows = await db
      .select({
        id: wikiPageVersions.id,
        pageId: wikiPageVersions.pageId,
        title: wikiPageVersions.title,
        editedBy: wikiPageVersions.editedBy,
        createdAt: wikiPageVersions.createdAt,
      })
      .from(wikiPageVersions)
      .where(eq(wikiPageVersions.pageId, pageId))
      .orderBy(desc(wikiPageVersions.createdAt))
      .limit(50)
    return reply.send(success({ versions: rows }))
  })

  // GET /pages/:pageId/versions/:versionId — 单个历史版本详情（含正文）
  app.get(
    '/pages/:pageId/versions/:versionId',
    { preHandler: requireLogin },
    async (request, reply) => {
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))
      const { pageId, versionId } = parseOrThrow(versionIdParamSchema, request.params)
      const page = await findActivePage(pageId)
      if (!page) return reply.status(404).send(error(404, '页面不存在'))
      const space = await findVisibleSpace(page.spaceId, userId)
      if (!space) return reply.status(404).send(error(404, '页面不存在'))
      const rows = await db
        .select()
        .from(wikiPageVersions)
        .where(and(eq(wikiPageVersions.id, versionId), eq(wikiPageVersions.pageId, pageId)))
        .limit(1)
      if (!rows[0]) return reply.status(404).send(error(404, '历史版本不存在'))
      return reply.send(success({ version: rows[0] }))
    },
  )

  // POST /pages/:pageId/versions/:versionId/restore — 回滚到历史版本（仅创建者，回滚前快照当前内容）
  app.post(
    '/pages/:pageId/versions/:versionId/restore',
    { preHandler: requireLogin },
    async (request, reply) => {
      const userId = request.userId
      if (!userId) return reply.status(401).send(error(401, '请先登录'))
      const { pageId, versionId } = parseOrThrow(versionIdParamSchema, request.params)
      const page = await findActivePage(pageId)
      if (!page) return reply.status(404).send(error(404, '页面不存在'))
      const spaceRows = await db
        .select()
        .from(wikiSpaces)
        .where(and(eq(wikiSpaces.id, page.spaceId), isNull(wikiSpaces.deletedAt)))
        .limit(1)
      const space = spaceRows[0]
      if (!space || space.ownerId !== userId) {
        return reply.status(403).send(error(403, '只有创建者可以回滚历史版本'))
      }
      const versionRows = await db
        .select()
        .from(wikiPageVersions)
        .where(and(eq(wikiPageVersions.id, versionId), eq(wikiPageVersions.pageId, pageId)))
        .limit(1)
      const version = versionRows[0]
      if (!version) return reply.status(404).send(error(404, '历史版本不存在'))
      await db.insert(wikiPageVersions).values({
        pageId: page.id,
        spaceId: page.spaceId,
        title: page.title,
        content: page.content,
        editedBy: userId,
      })
      const restored = await db
        .update(wikiPages)
        .set({
          title: version.title,
          content: version.content,
          updatedBy: userId,
          updatedAt: new Date(),
        })
        .where(eq(wikiPages.id, pageId))
        .returning()
      return reply.send(success({ page: restored[0] }))
    },
  )
}
