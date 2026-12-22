// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * community/circles 子路由(从 community.ts 拆分)。
 * 包含 sections: Circles
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate, hasHumanJwtCredential } from '../../plugins/auth.js'
import { isJwtSystemAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import {
  createPost,
  deletePost,
  findCircleById,
  findCircleByIdOrSlug,
  findCirclePosts,
  findCircles,
  findPostById,
  isCircleMember,
  parseCircleIdentifier,
  updatePost,
} from '../../db/community-queries.js'
import {
  circleCategories,
  circleMembers,
  circlePostComments,
  circlePostLikes,
  circlePosts,
  circles,
} from '@ihui/database'
import {
  ADMIN_ROLE_ID,
  circleIdParamSchema,
  createPostSchema,
  errRespSchema,
  listCirclePostsQuery,
  listCirclesQuery,
  updatePostSchema,
  uuidParamSchema,
} from './_shared.js'
import { buildResponseSchema, paginationQuerySchema } from '../../utils/api-schemas.js'
import { sanitizeUgcInput } from '../../db/sensitive-words-queries.js'
import { isUuidString } from '../../utils/uuid.js'

const circlesRoutes: FastifyPluginAsync = async (server) => {
  // 鉴权:GET /circles(列表)与 GET /circles/:id(详情)公开访问,其他路由需登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    if (request.method === 'GET') {
      const path = request.url.split('?')[0] ?? ''
      // 公开读取路由:/circles, /circles/:id, /circles/:id/posts, /circles/:id/posts/:pid/comments
      if (
        path === '/api/circles' ||
        /^\/api\/circles\/[^/?]+$/.test(path) ||
        /^\/api\/circles\/[^/?]+\/posts$/.test(path) ||
        /^\/api\/circles\/[^/?]+\/posts\/[^/?]+\/comments$/.test(path)
      ) {
        // 公开读保持匿名可用:未携带人用凭据直接放行;带了则尝试解析,仅用于让管理员
        // 绕过 isPublished 可见性闸(凭据无效也不得把公开读变成 401,故失败按匿名处理)。
        if (hasHumanJwtCredential(request)) {
          try {
            await authenticate(request)
          } catch {
            /* 公开读不因凭据无效而拒绝 */
          }
        }
        return
      }
    }
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  })

  // ===== Circles =====

  // GET /circles - 圈子列表(?page&pageSize&search)
  server.get(
    '/circles',
    {
      schema: {
        summary: '圈子列表',
        tags: ['community'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
            search: { type: 'string', description: '名称/描述模糊搜索(可选)' },
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const parsed = listCirclesQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, search } = parsed.data
      const { list, total } = await findCircles({
        page,
        pageSize,
        search,
        viewerId: request.userId,
      })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /circles/:id - 圈子详情(支持 UUID 或 slug)
  server.get(
    '/circles/:id',
    {
      schema: {
        summary: '圈子详情',
        tags: ['community'],
        params: {
          type: 'object',
          properties: { id: { type: 'string', description: '圈子 ID 或 slug' } },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: errRespSchema,
        },
      },
    },
    async (request, reply) => {
      const parsed = circleIdParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // F-336:id 段按"纯数字/UUID → id,合法 slug → slug"统一判定(parseCircleIdentifier),
      // 非法形态(含 %、空格、超长)在进 SQL 之前回 400,不做任何查询。
      if (!parseCircleIdentifier(parsed.data.id)) {
        return reply.status(400).send(error(400, '无效的圈子 ID 或 slug'))
      }
      // F-330 可见性闸:对外详情只认 isPublished=true 的圈子;管理员绕过以便管理端查看。
      // 非管理员命中隐藏圈子一律 404(不暴露存在性);第二段判定防查询口径漂移。
      const isAdmin = isJwtSystemAdmin(request)
      const circle = await findCircleByIdOrSlug(parsed.data.id, {
        publishedOnly: !isAdmin,
        viewerId: request.userId,
      })
      if (!circle || (!isAdmin && !circle.isPublished)) {
        return reply.status(404).send(error(404, '圈子不存在'))
      }
      return reply.send(success({ circle }))
    },
  )

  // GET /circles/categories - 圈子分类树
  server.get(
    '/circles/categories',
    {
      schema: {
        summary: '圈子分类树',
        tags: ['community'],
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          401: errRespSchema,
          500: errRespSchema,
        },
      },
    },
    async (_request, reply) => {
      try {
        const rows = await db
          .select({
            id: circleCategories.id,
            pid: circleCategories.pid,
            name: circleCategories.name,
            sort_order: circleCategories.sortOrder,
            is_show: circleCategories.isShow,
            icon: circleCategories.icon,
          })
          .from(circleCategories)
          .where(eq(circleCategories.isShow, true))
          .orderBy(asc(circleCategories.sortOrder), asc(circleCategories.name))
        const categories = rows as unknown as Array<{
          id: string
          pid: string | null
          name: string
          sort_order: number
          is_show: boolean
          icon: string | null
        }>
        // 构建分类树
        const buildTree = (parentId: string | null): Array<Record<string, unknown>> => {
          return categories
            .filter((c) => (parentId === null ? c.pid === null : c.pid === parentId))
            .map((c) => ({
              id: c.id,
              name: c.name,
              icon: c.icon,
              sortOrder: c.sort_order,
              children: buildTree(c.id),
            }))
        }
        const tree = buildTree(null)
        return reply.send(success({ categories: tree }))
      } catch (e) {
        _request.log.error(e)
        return reply.status(500).send(error(500, '查询圈子分类失败'))
      }
    },
  )

  // GET /circles/:id/members - 圈子成员列表
  server.get(
    '/circles/:id/members',
    {
      schema: {
        summary: '圈子成员列表',
        tags: ['community'],
        querystring: {
          type: 'object',
          properties: {
            page: { type: 'integer', minimum: 1, default: 1 },
            pageSize: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: errRespSchema,
        },
      },
    },
    async (request, reply) => {
      const parsedP = circleIdParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      if (!isUuidString(parsedP.data.id)) return reply.status(404).send(error(404, '圈子不存在'))
      const parsedQ = listCirclePostsQuery.safeParse(request.query)
      if (!parsedQ.success) {
        return reply.status(400).send(error(400, parsedQ.error.issues[0]?.message ?? '参数错误'))
      }
      const circle = await findCircleByIdOrSlug(parsedP.data.id)
      if (!circle) {
        return reply.status(404).send(error(404, '圈子不存在'))
      }
      const { page, pageSize } = parsedQ.data
      const offset = (page - 1) * pageSize
      try {
        const listRows = await db.execute(sql`
        SELECT cm.id, cm.user_id, cm.role, cm.status, cm.created_at,
               u.nickname, u.avatar
        FROM circle_members cm
        LEFT JOIN users u ON u.id = cm.user_id
        WHERE cm.circle_id = ${circle.id} AND cm.status = 1
        ORDER BY cm.created_at ASC
        LIMIT ${pageSize} OFFSET ${offset}
      `)
        const countRows = await db.execute(sql`
        SELECT count(*)::int AS count FROM circle_members
        WHERE circle_id = ${circle.id} AND status = 1
      `)
        const total = (countRows[0] as { count?: number } | undefined)?.count ?? 0
        return reply.send(
          success({ list: listRows as Array<Record<string, unknown>>, total, page, pageSize }),
        )
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '查询圈子成员失败'))
      }
    },
  )

  // POST /circles/:id/members - 加入圈子
  server.post(
    '/circles/:id/members',
    {
      schema: {
        summary: '加入圈子',
        tags: ['community'],
        response: {
          201: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const parsedP = circleIdParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      const circle = await findCircleByIdOrSlug(parsedP.data.id)
      if (!circle) {
        return reply.status(404).send(error(404, '圈子不存在'))
      }
      const userId = request.userId!
      try {
        await db
          .insert(circleMembers)
          .values({
            circleId: circle.id,
            userId,
            role: 'member',
            status: 1,
          })
          .onConflictDoUpdate({
            target: [circleMembers.circleId, circleMembers.userId],
            set: { status: 1, updatedAt: new Date() },
          })
        return reply.status(201).send(success({ circleId: circle.id, userId, joined: true }))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '加入圈子失败'))
      }
    },
  )

  // DELETE /circles/:id/members - 退出圈子
  server.delete(
    '/circles/:id/members',
    {
      schema: {
        summary: '退出圈子',
        tags: ['community'],
        response: buildResponseSchema(400, 401, 404, 500),
      },
    },
    async (request, reply) => {
      const parsedP = circleIdParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      if (!isUuidString(parsedP.data.id)) return reply.status(400).send(error(400, 'id 格式不正确'))
      const circle = await findCircleByIdOrSlug(parsedP.data.id)
      if (!circle) {
        return reply.status(404).send(error(404, '圈子不存在'))
      }
      const userId = request.userId!
      try {
        await db
          .update(circleMembers)
          .set({ status: 0, updatedAt: new Date() })
          .where(and(eq(circleMembers.circleId, circle.id), eq(circleMembers.userId, userId)))
        return reply.send(success({ circleId: circle.id, userId, left: true }))
      } catch (e) {
        request.log.error(e)
        return reply.status(500).send(error(500, '退出圈子失败'))
      }
    },
  )

  // GET /circles/:id/posts - 圈子帖子列表
  server.get(
    '/circles/:id/posts',
    {
      schema: {
        summary: '圈子帖子列表',
        tags: ['community'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: errRespSchema,
        },
      },
    },
    async (request, reply) => {
      const parsedP = circleIdParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      // F-336:与 GET /circles/:id 共用 parseCircleIdentifier —— id 段按"纯数字/UUID → id,
      // 合法 slug → slug"判定;非法形态(含 %、空格、超长)进 SQL 之前回 400,零查询。
      if (!parseCircleIdentifier(parsedP.data.id)) {
        return reply.status(400).send(error(400, '无效的圈子 ID 或 slug'))
      }
      const parsedQ = listCirclePostsQuery.safeParse(request.query)
      if (!parsedQ.success) {
        return reply.status(400).send(error(400, parsedQ.error.issues[0]?.message ?? '参数错误'))
      }
      // F-330 可见性闸:先判圈子可见性再查帖子 —— 隐藏圈子对非管理员直接 404,
      // 不产生帖子查询(也不暴露圈子存在性);管理员绕过。
      const isAdmin = isJwtSystemAdmin(request)
      const circle = await findCircleByIdOrSlug(parsedP.data.id, { publishedOnly: !isAdmin })
      if (!circle || (!isAdmin && !circle.isPublished)) {
        return reply.status(404).send(error(404, '圈子不存在'))
      }
      const { page, pageSize } = parsedQ.data
      // F-335:圈子帖子流同样服从 visibility(匿名仅 public;作者/关注者按口径;管理员全见)。
      const { list, total } = await findCirclePosts(circle.id, {
        page,
        pageSize,
        viewer: { userId: request.userId, isAdmin },
      })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // POST /circles/:id/posts - 发帖
  server.post(
    '/circles/:id/posts',
    {
      schema: {
        summary: '在圈子发帖',
        tags: ['community'],
        body: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '帖子标题' },
            content: { type: 'string', description: '帖子内容' },
            images: {
              type: 'array',
              items: { type: 'string' },
              description: '图片 URL 数组(可选)',
            },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          403: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
            description: '非圈子成员或被禁言',
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: errRespSchema,
        },
      },
    },
    async (request, reply) => {
      const parsedP = circleIdParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      const body = createPostSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      // F-330 发帖闸口径:
      //  - 圈子隐藏/不存在 ⇒ 404(不暴露存在性),管理员绕过;
      //  - 圈子表无 isPublic/joinType 一类"公开可加入/开放发帖"字段 ⇒ 已发布圈子
      //    也仅 circle_members 在册成员(status=1)可发帖,非成员 403;管理员绕过。
      const isAdmin = isJwtSystemAdmin(request)
      const circle = await findCircleByIdOrSlug(parsedP.data.id, { publishedOnly: !isAdmin })
      if (!circle || (!isAdmin && !circle.isPublished)) {
        return reply.status(404).send(error(404, '圈子不存在'))
      }
      if (!isAdmin && !(await isCircleMember(circle.id, request.userId!))) {
        return reply.status(403).send(error(403, '加入圈子后才能发帖'))
      }
      // P0 合规:发帖内容敏感词过滤
      const filtered = await sanitizeUgcInput(
        { title: body.data.title, content: body.data.content },
        {
          action: 'ugc.post.create',
          resourceType: 'post',
          userId: request.userId,
          ip: request.ip,
          userAgent: request.headers['user-agent'] as string | undefined,
        },
      )
      if (!filtered.ok) {
        return reply.status(400).send(error(400, '内容含违规词,发布失败'))
      }
      const post = await createPost(circle.id, request.userId!, {
        title: filtered.fields.title!.text,
        content: filtered.fields.content!.text,
        images: body.data.images ?? null,
      })
      return reply.status(201).send(success({ post }))
    },
  )

  // GET /circles/posts/:id - 帖子详情
  server.get(
    '/circles/posts/:id',
    {
      schema: {
        summary: '帖子详情',
        tags: ['community'],
        response: {
          200: {
            type: 'object',
            properties: {
              code: { type: 'number' },
              message: { type: 'string' },
              data: { type: 'object', additionalProperties: true },
            },
          },
          400: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          401: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: errRespSchema,
        },
      },
    },
    async (request, reply) => {
      const parsed = uuidParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      // F-335:详情按可见性读 —— public 所有人;followers 关注者与作者;private 仅作者;管理员全见。
      // 非可见帖按"不存在"处理(404),不暴露其存在性。
      const viewer = {
        userId: request.userId,
        isAdmin: isJwtSystemAdmin(request),
      }
      const post = await findPostById(parsed.data.id, viewer)
      if (!post) {
        return reply.status(404).send(error(404, '帖子不存在'))
      }
      let liked = false
      if (request.userId) {
        const [likeRow] = await db
          .select({ id: circlePostLikes.id })
          .from(circlePostLikes)
          .where(and(eq(circlePostLikes.postId, post.id), eq(circlePostLikes.userId, request.userId)))
          .limit(1)
        liked = !!likeRow
      }
      return reply.send(success({ post, liked }))
    },
  )

  // PATCH /circles/posts/:id - 编辑帖子(仅本人)
  server.patch('/circles/posts/:id', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = updatePostSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findPostById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '只能编辑自己的帖子'))
    }
    // P0 合规:编辑帖子同样过滤
    const toCheck: Record<string, string> = {}
    if (body.data.title !== undefined) toCheck.title = body.data.title
    if (body.data.content !== undefined) toCheck.content = body.data.content
    if (Object.keys(toCheck).length > 0) {
      const filtered = await sanitizeUgcInput(toCheck, {
        action: 'ugc.post.update',
        resourceType: 'post',
        resourceId: parsed.data.id,
        userId: request.userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      })
      if (!filtered.ok) {
        return reply.status(400).send(error(400, '内容含违规词,编辑失败'))
      }
      if (body.data.title !== undefined) body.data.title = filtered.fields.title!.text
      if (body.data.content !== undefined) body.data.content = filtered.fields.content!.text
    }
    const updated = await updatePost(parsed.data.id, request.userId!, body.data)
    return reply.send(success({ post: updated }))
  })

  // DELETE /circles/posts/:id - 删除帖子(仅本人)
  server.delete('/circles/posts/:id', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findPostById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '只能删除自己的帖子'))
    }
    const removed = await deletePost(parsed.data.id, request.userId!)
    return reply.send(success({ id: parsed.data.id, deleted: removed }))
  })

  // POST /circles - 创建圈子
  server.post('/circles', async (request, reply) => {
    const body = z
      .object({
        name: z.string().min(1).max(100),
        description: z.string().max(2000).optional().nullable(),
        coverImage: z.string().max(512).optional().nullable(),
        categoryId: z.uuid().optional().nullable(),
        isPublished: z.boolean().optional(),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    // P0 合规:圈子名称/简介敏感词过滤
    const desc = body.data.description ?? ''
    const filtered = await sanitizeUgcInput(
      { name: body.data.name, description: desc },
      {
        action: 'ugc.circle.create',
        resourceType: 'circle',
        userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      },
    )
    if (!filtered.ok) {
      return reply.status(400).send(error(400, '内容含违规词,创建失败'))
    }
    const slug = `${body.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`
    const [created] = await db
      .insert(circles)
      .values({
        name: filtered.fields.name!.text,
        slug,
        description: filtered.fields.description!.text || null,
        coverImage: body.data.coverImage ?? null,
        categoryId: body.data.categoryId ?? null,
        isPublished: body.data.isPublished ?? true,
        createdBy: userId,
        memberCount: 1,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '创建圈子失败'))
    return reply.status(201).send(success({ circle: created }))
  })

  // PUT /circles/:id - 修改圈子(仅创建者或管理员)
  server.put('/circles/:id', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z
      .object({
        name: z.string().min(1).max(100).optional(),
        description: z.string().max(2000).nullable().optional(),
        coverImage: z.string().max(512).nullable().optional(),
        categoryId: z.uuid().nullable().optional(),
        isPublished: z.boolean().optional(),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findCircleById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '圈子不存在'))
    }
    const roleId = request.jwtPayload?.roleId ?? 0
    if (existing.createdBy !== request.userId && roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '只能修改自己创建的圈子'))
    }
    // P0 合规:修改圈子名称/简介敏感词过滤
    const toCheck: Record<string, string> = {}
    if (body.data.name !== undefined) toCheck.name = body.data.name
    if (body.data.description !== undefined) toCheck.description = body.data.description ?? ''
    if (Object.keys(toCheck).length > 0) {
      const filtered = await sanitizeUgcInput(toCheck, {
        action: 'ugc.circle.update',
        resourceType: 'circle',
        resourceId: parsed.data.id,
        userId: request.userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      })
      if (!filtered.ok) {
        return reply.status(400).send(error(400, '内容含违规词,修改失败'))
      }
      if (body.data.name !== undefined) body.data.name = filtered.fields.name!.text
      if (body.data.description !== undefined) {
        body.data.description = filtered.fields.description!.text
      }
    }
    const updateData: Record<string, unknown> = { updatedAt: new Date() }
    if (body.data.name !== undefined) updateData.name = body.data.name
    if (body.data.description !== undefined) updateData.description = body.data.description
    if (body.data.coverImage !== undefined) updateData.coverImage = body.data.coverImage
    if (body.data.categoryId !== undefined) updateData.categoryId = body.data.categoryId
    if (body.data.isPublished !== undefined) updateData.isPublished = body.data.isPublished
    const [updated] = await db
      .update(circles)
      .set(updateData)
      .where(eq(circles.id, parsed.data.id))
      .returning()
    if (!updated) return reply.status(500).send(error(500, '修改圈子失败'))
    return reply.send(success({ circle: updated }))
  })

  // POST /circles/posts/:id/like - 点赞/取消点赞
  server.post('/circles/posts/:id/like', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const post = await findPostById(parsed.data.id)
    if (!post) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    const userId = request.userId!
    const [existing] = await db
      .select()
      .from(circlePostLikes)
      .where(and(eq(circlePostLikes.postId, parsed.data.id), eq(circlePostLikes.userId, userId)))
      .limit(1)
    if (existing) {
      await db.delete(circlePostLikes).where(eq(circlePostLikes.id, existing.id))
      const [updated] = await db
        .update(circlePosts)
        .set({ likeCount: Math.max(0, post.likeCount - 1), updatedAt: new Date() })
        .where(eq(circlePosts.id, parsed.data.id))
        .returning()
      return reply.send(success({ liked: false, likeCount: updated?.likeCount ?? 0 }))
    }
    await db.insert(circlePostLikes).values({ postId: parsed.data.id, userId })
    const [updated] = await db
      .update(circlePosts)
      .set({ likeCount: post.likeCount + 1, updatedAt: new Date() })
      .where(eq(circlePosts.id, parsed.data.id))
      .returning()
    return reply.send(success({ liked: true, likeCount: updated?.likeCount ?? post.likeCount + 1 }))
  })

  // GET /circles/posts/:id/comments - 帖子评论列表
  server.get('/circles/posts/:id/comments', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = z
      .object({
        page: z.coerce.number().optional().default(1),
        // P1 修复(2026-08-06): 分页 pageSize 补上限
        pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
      })
      .parse(request.query)
    const list = await db
      .select()
      .from(circlePostComments)
      .where(eq(circlePostComments.postId, parsed.data.id))
      .orderBy(desc(circlePostComments.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return reply.send(success({ list, page: Number(page), pageSize: Number(pageSize) }))
  })

  // POST /circles/posts/:id/comment - 发表评论
  server.post('/circles/posts/:id/comment', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z
      .object({
        content: z.string().min(1).max(20000),
        pid: z.uuid().optional().nullable(),
        replyUserId: z.uuid().optional().nullable(),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const post = await findPostById(parsed.data.id)
    if (!post) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    const userId = request.userId!
    // F-332:回复对象校验 —— pid 必须属于本帖,replyUserId 必须等于父评论作者
    // (或被省略后归一为父评论作者);无 pid 的顶级评论不允许指定 replyUserId。
    let replyUserId: string | null = null
    if (body.data.pid) {
      const [parent] = await db
        .select()
        .from(circlePostComments)
        .where(
          and(
            eq(circlePostComments.id, body.data.pid),
            eq(circlePostComments.postId, parsed.data.id),
          ),
        )
        .limit(1)
      if (!parent) {
        return reply.status(400).send(error(400, '父评论不存在或不属于本帖'))
      }
      if (body.data.replyUserId && body.data.replyUserId !== parent.userId) {
        return reply.status(400).send(error(400, 'replyUserId 与父评论作者不一致'))
      }
      replyUserId = parent.userId
    } else if (body.data.replyUserId) {
      return reply.status(400).send(error(400, '顶级评论不能指定 replyUserId'))
    }
    // P0 合规:评论内容敏感词过滤
    const filtered = await sanitizeUgcInput(
      { content: body.data.content },
      {
        action: 'ugc.comment.create',
        resourceType: 'comment',
        userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      },
    )
    if (!filtered.ok) {
      return reply.status(400).send(error(400, '评论含违规词,提交失败'))
    }
    const [created] = await db
      .insert(circlePostComments)
      .values({
        postId: parsed.data.id,
        userId,
        content: filtered.fields.content!.text,
        pid: body.data.pid ?? null,
        replyUserId,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '发表评论失败'))
    // F-332:replyCount 原子自增,禁止读改写(post.replyCount + 1)造成并发丢更新
    await db
      .update(circlePosts)
      .set({ replyCount: sql`${circlePosts.replyCount} + 1`, updatedAt: new Date() })
      .where(eq(circlePosts.id, parsed.data.id))
    return reply.status(201).send(success({ comment: created }))
  })
}
export default circlesRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
