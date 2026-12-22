// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * community/asks 子路由(从 community.ts 拆分)。
 * 包含 sections: Asks, 圈子管理（管理员）
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../../plugins/auth.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error, emptyToUndefined } from '../../utils/response.js'
import { booleanStringSchemaOptional } from '../../utils/parse-boolean.js'
import { sanitizeUgcInput } from '../../db/sensitive-words-queries.js'
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { db, dbRead } from '../../db/index.js'
import {
  acceptAnswer,
  createAnswer,
  createAsk,
  deleteAsk,
  deleteCircle,
  findAskAnswers,
  findAskById,
  findAsks,
  findCircleById,
  findPostById,
  findPostByIdForAdmin,
  updateAsk,
  updateCircleShowStatus,
} from '../../db/community-queries.js'
import {
  askAnswers,
  asks,
  circlePostComments,
  circlePostLikes,
  circlePosts,
  circles,
  users,
} from '@ihui/database'
import {
  circleShowSchema,
  createAnswerSchema,
  createAskSchema,
  errRespSchema,
  listAskAnswersQuery,
  listAsksQuery,
  updateAskSchema,
  uuidParamSchema,
} from './_shared.js'
import { buildResponseSchema, paginationQuerySchema } from '../../utils/api-schemas.js'

const asksRoutes: FastifyPluginAsync = async (server) => {
  // 统一鉴权：所有 circles / asks 路由均需登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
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
  // ===== Asks =====

  // GET /asks - 问答列表(?page&pageSize&search&resolved)
  server.get(
    '/asks',
    {
      schema: {
        summary: '问答列表',
        tags: ['community'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
            search: { type: 'string', description: '标题/内容模糊搜索(可选)' },
            resolved: { type: 'boolean', description: '是否已解决筛选(可选)' },
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const parsed = listAsksQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, search, resolved } = parsed.data
      const { list, total } = await findAsks({ page, pageSize, search, resolved })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /asks/:id - 问答详情
  server.get(
    '/asks/:id',
    {
      schema: {
        summary: '问答详情',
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
      const ask = await findAskById(parsed.data.id)
      if (!ask) {
        return reply.status(404).send(error(404, '问答不存在'))
      }
      return reply.send(success({ ask }))
    },
  )

  // POST /asks - 提问
  server.post(
    '/asks',
    {
      schema: {
        summary: '创建问答',
        tags: ['community'],
        body: {
          type: 'object',
          properties: {
            title: { type: 'string', description: '问题标题' },
            content: { type: 'string', description: '问题内容' },
            tags: { type: 'array', items: { type: 'string' }, description: '标签数组(可选)' },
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
        },
      },
    },
    async (request, reply) => {
      const body = createAskSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      // P0 合规:提问内容敏感词过滤
      const filtered = await sanitizeUgcInput(
        { title: body.data.title, content: body.data.content },
        {
          action: 'ugc.ask.create',
          resourceType: 'ask',
          userId: request.userId,
          ip: request.ip,
          userAgent: request.headers['user-agent'] as string | undefined,
        },
      )
      if (!filtered.ok) {
        return reply.status(400).send(error(400, '内容含违规词,提问失败'))
      }
      const ask = await createAsk(request.userId!, {
        title: filtered.fields.title!.text,
        content: filtered.fields.content!.text,
        tags: body.data.tags,
      })
      return reply.status(201).send(success({ ask }))
    },
  )

  // PATCH /asks/:id - 编辑问题(仅本人)
  server.patch('/asks/:id', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = updateAskSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findAskById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '问答不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '只能编辑自己的问题'))
    }
    // P0 合规:编辑问题过滤
    const toCheck: Record<string, string> = {}
    if (body.data.title !== undefined) toCheck.title = body.data.title
    if (body.data.content !== undefined) toCheck.content = body.data.content
    if (Object.keys(toCheck).length > 0) {
      const filtered = await sanitizeUgcInput(toCheck, {
        action: 'ugc.ask.update',
        resourceType: 'ask',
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
    const updated = await updateAsk(parsed.data.id, request.userId!, body.data)
    return reply.send(success({ ask: updated }))
  })

  // DELETE /asks/:id - 删除问题(仅本人)
  server.delete('/asks/:id', async (request, reply) => {
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findAskById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '问答不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '只能删除自己的问题'))
    }
    const removed = await deleteAsk(parsed.data.id, request.userId!)
    return reply.send(success({ id: parsed.data.id, deleted: removed }))
  })

  // GET /asks/:id/answers - 回答列表
  server.get(
    '/asks/:id/answers',
    {
      schema: {
        summary: '问答回答列表',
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
      const parsedP = uuidParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      const parsedQ = listAskAnswersQuery.safeParse(request.query)
      if (!parsedQ.success) {
        return reply.status(400).send(error(400, parsedQ.error.issues[0]?.message ?? '参数错误'))
      }
      const ask = await findAskById(parsedP.data.id)
      if (!ask) {
        return reply.status(404).send(error(404, '问答不存在'))
      }
      const { page, pageSize } = parsedQ.data
      const { list, total } = await findAskAnswers(ask.id, { page, pageSize })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // POST /asks/:id/answers - 回答
  server.post(
    '/asks/:id/answers',
    {
      schema: {
        summary: '创建回答',
        tags: ['community'],
        body: {
          type: 'object',
          properties: {
            content: { type: 'string', description: '回答内容' },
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
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
          500: errRespSchema,
        },
      },
    },
    async (request, reply) => {
      const parsedP = uuidParamSchema.safeParse(request.params)
      if (!parsedP.success) {
        return reply.status(400).send(error(400, parsedP.error.issues[0]?.message ?? '参数错误'))
      }
      const body = createAnswerSchema.safeParse(request.body)
      if (!body.success) {
        return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
      }
      const ask = await findAskById(parsedP.data.id)
      if (!ask) {
        return reply.status(404).send(error(404, '问答不存在'))
      }
      // P0 合规:回答内容敏感词过滤
      const filtered = await sanitizeUgcInput(
        { content: body.data.content },
        {
          action: 'ugc.answer.create',
          resourceType: 'ask_answer',
          resourceId: parsedP.data.id,
          userId: request.userId,
          ip: request.ip,
          userAgent: request.headers['user-agent'] as string | undefined,
        },
      )
      if (!filtered.ok) {
        return reply.status(400).send(error(400, '内容含违规词,提交失败'))
      }
      const answer = await createAnswer(ask.id, request.userId!, filtered.fields.content!.text)
      return reply.status(201).send(success({ answer }))
    },
  )

  // POST /asks/answers/:id/accept - 采纳答案(仅提问者)
  server.post(
    '/asks/answers/:id/accept',
    {
      schema: {
        summary: '采纳答案',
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
          403: {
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
      const accepted = await acceptAnswer(parsed.data.id, request.userId!)
      if (!accepted) {
        // 答案不存在或当前用户不是提问者，统一返回 404 避免泄露存在性
        return reply.status(404).send(error(404, '答案不存在或无权采纳'))
      }
      return reply.send(success({ answer: accepted }))
    },
  )

  // ===== 圈子管理（管理员） =====

  // DELETE /admin/circles/:id - 管理员删除圈子
  server.delete('/admin/circles/:id', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findCircleById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '圈子不存在'))
    }
    const removed = await deleteCircle(parsed.data.id)
    return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
  })

  // PUT /admin/circles/:id/show - 更新圈子显示状态
  server.put('/admin/circles/:id/show', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const idParsed = uuidParamSchema.safeParse(request.params)
    if (!idParsed.success) {
      return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const parsed = circleShowSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findCircleById(idParsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '圈子不存在'))
    }
    const circle = await updateCircleShowStatus(idParsed.data.id, parsed.data.isPublished)
    return reply.send(success({ circle }))
  })

  // GET /admin/circles - 管理员圈子列表(支持 search + isPublished 过滤)
  server.get('/admin/circles', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        search: z.transform(emptyToUndefined).pipe(z.string().min(1).max(200).optional()),
        // P1 修复(2026-08-06):z.coerce.boolean() 将 "false"/"0" 解析为 true,改用严格布尔 schema
        isPublished: booleanStringSchemaOptional,
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, search, isPublished } = parsed.data
    const conds: Array<ReturnType<typeof eq>> = []
    if (search) conds.push(ilike(circles.name, `%${search}%`))
    if (isPublished !== undefined) conds.push(eq(circles.isPublished, isPublished))
    const where = conds.length > 0 ? and(...conds) : undefined
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(circles)
        .where(where)
        .orderBy(desc(circles.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`COUNT(*)` })
        .from(circles)
        .where(where),
    ])
    return reply.send(success({ list, total: Number(totalRows[0]?.count ?? 0), page, pageSize }))
  })

  // POST /admin/circles - 管理员创建圈子
  server.post('/admin/circles', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const body = z
      .object({
        name: z.string().min(1).max(100),
        slug: z.string().min(1).max(120).optional(),
        description: z.string().max(2000).optional().nullable(),
        coverImage: z.string().max(512).optional().nullable(),
        cidList: z.array(z.uuid()).max(50).optional(),
        isPublished: z.boolean().optional(),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const slug =
      body.data.slug ??
      `${body.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`
    const [created] = await db
      .insert(circles)
      .values({
        name: body.data.name,
        slug,
        description: body.data.description ?? null,
        coverImage: body.data.coverImage ?? null,
        cidList: body.data.cidList ?? null,
        isPublished: body.data.isPublished ?? true,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '创建圈子失败'))
    return reply.status(201).send(success({ circle: created }))
  })

  // PUT /admin/circles/:id - 管理员编辑圈子(全字段 optional)
  server.put('/admin/circles/:id', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z
      .object({
        name: z.string().min(1).max(100).optional(),
        slug: z.string().min(1).max(120).optional(),
        description: z.string().max(2000).nullable().optional(),
        coverImage: z.string().max(512).nullable().optional(),
        cidList: z.array(z.uuid()).max(50).nullable().optional(),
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
    const updateData: Record<string, unknown> = { updatedAt: new Date() }
    if (body.data.name !== undefined) updateData.name = body.data.name
    if (body.data.slug !== undefined) updateData.slug = body.data.slug
    if (body.data.description !== undefined) updateData.description = body.data.description
    if (body.data.coverImage !== undefined) updateData.coverImage = body.data.coverImage
    if (body.data.cidList !== undefined) updateData.cidList = body.data.cidList
    if (body.data.isPublished !== undefined) updateData.isPublished = body.data.isPublished
    const [updated] = await db
      .update(circles)
      .set(updateData)
      .where(eq(circles.id, parsed.data.id))
      .returning()
    if (!updated) return reply.status(500).send(error(500, '修改圈子失败'))
    return reply.send(success({ circle: updated }))
  })

  // ===== 圈子帖子管理（管理员） =====

  // GET /admin/circles/posts - 管理员圈子帖子列表(支持 keyword + status + circleId 过滤)
  server.get('/admin/circles/posts', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        keyword: z.transform(emptyToUndefined).pipe(z.string().min(1).max(200).optional()),
        status: z
          .transform(emptyToUndefined)
          .pipe(z.enum(['published', 'deleted', 'pending', 'rejected']).optional()),
        circleId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, keyword, status, circleId } = parsed.data
    const conds: Array<ReturnType<typeof eq>> = []
    if (keyword) {
      const kw = `%${keyword}%`
      conds.push(or(ilike(circlePosts.title, kw), ilike(circlePosts.content, kw))!)
    }
    if (status === 'published') conds.push(eq(circlePosts.status, 1))
    else if (status === 'deleted') conds.push(eq(circlePosts.status, -1))
    else if (status === 'pending') conds.push(eq(circlePosts.status, 2))
    else if (status === 'rejected') conds.push(eq(circlePosts.status, 3))
    if (circleId) conds.push(eq(circlePosts.circleId, circleId))
    const where = conds.length > 0 ? and(...conds) : undefined
    const offset = (page - 1) * pageSize
    const cols = {
      id: circlePosts.id,
      content: circlePosts.content,
      images: circlePosts.images,
      status: circlePosts.status,
      viewCount: circlePosts.viewCount,
      commentCount: circlePosts.replyCount,
      likeCount: circlePosts.likeCount,
      createdAt: circlePosts.createdAt,
      authorId: users.id,
      authorNickname: users.nickname,
      authorAvatar: users.avatar,
      circleId: circles.id,
      circleName: circles.name,
    }
    const [rows, totalRows] = await Promise.all([
      dbRead
        .select(cols)
        .from(circlePosts)
        .leftJoin(users, eq(users.id, circlePosts.userId))
        .leftJoin(circles, eq(circles.id, circlePosts.circleId))
        .where(where)
        .orderBy(desc(circlePosts.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`COUNT(*)` })
        .from(circlePosts)
        .where(where),
    ])
    const list = rows.map((r) => {
      const statusStr =
        r.status === 1
          ? ('published' as const)
          : r.status === 2
            ? ('pending' as const)
            : r.status === 3
              ? ('rejected' as const)
              : ('deleted' as const)
      return {
        id: r.id,
        content: r.content,
        images: (r.images ?? []) as string[],
        status: statusStr,
        author: {
          id: r.authorId ?? '',
          nickname: r.authorNickname ?? '',
          avatar: r.authorAvatar ?? null,
        },
        circle: {
          id: r.circleId ?? '',
          name: r.circleName ?? '',
        },
        viewCount: r.viewCount,
        commentCount: r.commentCount,
        likeCount: r.likeCount,
        favoriteCount: 0,
        createdAt: r.createdAt,
      }
    })
    return reply.send(success({ list, total: Number(totalRows[0]?.count ?? 0), page, pageSize }))
  })

  // DELETE /admin/circles/posts/:id - 管理员删除帖子(软删:status=-1)
  server.delete('/admin/circles/posts/:id', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    // F-176:管理端需看见已下架(status!=1)帖子,走不过滤的读函数。
    const existing = await findPostByIdForAdmin(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    await db
      .update(circlePosts)
      .set({ status: -1, updatedAt: new Date() })
      .where(eq(circlePosts.id, parsed.data.id))
    return reply.send(success(null))
  })

  // PUT /admin/circles/posts/:id/audit - 管理员审核帖子(更新 status 字段)
  // status 映射: published=1, pending=2, rejected=3
  server.put('/admin/circles/posts/:id/audit', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z
      .object({
        status: z.enum(['published', 'pending', 'rejected']),
      })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    // F-176:管理端审核需看见已下架/待审(status!=1)帖子,走不过滤的读函数。
    const existing = await findPostByIdForAdmin(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    const statusMap: Record<string, number> = {
      published: 1,
      pending: 2,
      rejected: 3,
    }
    const [updated] = await db
      .update(circlePosts)
      .set({ status: statusMap[body.data.status], updatedAt: new Date() })
      .where(eq(circlePosts.id, parsed.data.id))
      .returning()
    if (!updated) return reply.status(500).send(error(500, '审核失败'))
    const statusStr =
      updated.status === 1
        ? ('published' as const)
        : updated.status === 2
          ? ('pending' as const)
          : updated.status === 3
            ? ('rejected' as const)
            : ('deleted' as const)
    return reply.send(success({ post: { id: updated.id, status: statusStr } }))
  })

  // GET /admin/circles/posts/:id/comments - 管理端帖子评论列表(分页)
  server.get('/admin/circles/posts/:id/comments', async (request, reply) => {
    await requireAdmin(request, reply)
    if (reply.sent) return
    const parsed = uuidParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const query = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .safeParse(request.query)
    if (!query.success) {
      return reply.status(400).send(error(400, query.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = query.data
    // F-176:管理端评论审计需看见已下架帖子的评论,走不过滤的读函数。
    const existing = await findPostByIdForAdmin(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '帖子不存在'))
    }
    const cols = {
      id: circlePostComments.id,
      content: circlePostComments.content,
      status: circlePostComments.status,
      likeCount: circlePostComments.likeCount,
      createdAt: circlePostComments.createdAt,
      pid: circlePostComments.pid,
      replyUserId: circlePostComments.replyUserId,
      authorId: users.id,
      authorNickname: users.nickname,
      authorAvatar: users.avatar,
    }
    const offset = (page - 1) * pageSize
    const [rows, totalRows] = await Promise.all([
      dbRead
        .select(cols)
        .from(circlePostComments)
        .leftJoin(users, eq(users.id, circlePostComments.userId))
        .where(eq(circlePostComments.postId, parsed.data.id))
        .orderBy(desc(circlePostComments.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`COUNT(*)` })
        .from(circlePostComments)
        .where(eq(circlePostComments.postId, parsed.data.id)),
    ])
    const list = rows.map((r) => ({
      id: r.id,
      content: r.content,
      status: r.status,
      likeCount: r.likeCount,
      createdAt: r.createdAt,
      pid: r.pid,
      replyUserId: r.replyUserId,
      author: {
        id: r.authorId ?? '',
        nickname: r.authorNickname ?? '',
        avatar: r.authorAvatar ?? null,
      },
    }))
    return reply.send(success({ list, total: Number(totalRows[0]?.count ?? 0), page, pageSize }))
  })

  // ===== 补建端点:问答批量/列表/采纳/相关 =====

  // GET /asks/question/list/by-ids - 按 ID 批量查询问题(query: ids 逗号分隔)
  server.get('/asks/question/list/by-ids', async (request, reply) => {
    const parsed = z.object({ ids: z.string().min(1, 'ids 不能为空') }).safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const ids = parsed.data.ids
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (ids.length === 0) {
      return reply.send(success({ list: [] }))
    }
    const list = await dbRead
      .select()
      .from(asks)
      .where(and(inArray(asks.id, ids), eq(asks.status, 1)))
      .orderBy(desc(asks.createdAt))
    return reply.send(success({ list }))
  })

  // GET /asks/member/question/list - 当前用户的问题列表(分页)
  server.get('/asks/member/question/list', async (request, reply) => {
    const parsed = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const userId = request.userId!
    const where = eq(asks.userId, userId)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(asks)
        .where(where)
        .orderBy(desc(asks.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`COUNT(*)` })
        .from(asks)
        .where(where),
    ])
    return reply.send(success({ list, total: Number(totalRows[0]?.count ?? 0), page, pageSize }))
  })

  // ===== 补建端点:我的问题数 / 我的回答数 =====
  //
  // 立因:packages/api-client 的 countMyQuestions()/countMyAnswers()(endpoints/community.ts:207,211)
  // 是整包再导出的发布面,后端零注册 ⇒ 任何端一旦消费就 404。
  //
  // 归属:只取 JWT 主体 request.userId(§5 认证不等于授权)——不从 query/body 拿身份,
  // 也不从被数的那些记录反推是谁的。
  //
  // 可见集口径 = status=1,与两张表的在册读档逐字一致:
  //  - asks:findAsks 的 conds 起点就是 eq(asks.status, 1),而 admin-asks 的 PUT /asks/:id/audit
  //    会把 status 置成非 1(审核未通过/隐藏)⇒ 不过滤就会把用户看不到的问题计进徽标;
  //  - ask_answers:findAskAnswers 用 eq(askAnswers.status, 1),而 DELETE /asks/answers/:id 是
  //    软删除(set status=-1)⇒ 不过滤就会把用户已删掉的回答计进去。
  //  同文件的 GET /asks/member/question/list 只按 userId 过滤,那是它自己偏松;
  //  新计数不跟着松,以免"我的问题数"包含看不见/已删的行。
  // GET /asks/my/count - 我提的问题数(data 直接是数字,对齐 api-client 的 ApiResult<number>)
  server.get('/asks/my/count', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const rows = await dbRead
      .select({ count: sql<number>`COUNT(*)` })
      .from(asks)
      .where(and(eq(asks.userId, userId), eq(asks.status, 1)))
    return reply.send(success(Number(rows[0]?.count ?? 0)))
  })

  // GET /asks/my/answers/count - 我写的回答数(可见集口径同上)
  server.get('/asks/my/answers/count', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '请先登录'))
    const rows = await dbRead
      .select({ count: sql<number>`COUNT(*)` })
      .from(askAnswers)
      .where(and(eq(askAnswers.userId, userId), eq(askAnswers.status, 1)))
    return reply.send(success(Number(rows[0]?.count ?? 0)))
  })

  // GET /asks/answer/list/by-ids - 按 ID 批量查询回答(query: ids)
  server.get('/asks/answer/list/by-ids', async (request, reply) => {
    const parsed = z.object({ ids: z.string().min(1, 'ids 不能为空') }).safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const ids = parsed.data.ids
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (ids.length === 0) {
      return reply.send(success({ list: [] }))
    }
    const list = await dbRead
      .select()
      .from(askAnswers)
      .where(and(inArray(askAnswers.id, ids), eq(askAnswers.status, 1)))
      .orderBy(desc(askAnswers.createdAt))
    return reply.send(success({ list }))
  })

  // POST /asks/answer/adopt - 采纳回答(body: answerId)
  server.post('/asks/answer/adopt', async (request, reply) => {
    const body = z
      .object({ answerId: z.uuid({ error: '无效的 answerId' }) })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const accepted = await acceptAnswer(body.data.answerId, request.userId!)
    if (!accepted) {
      return reply.status(404).send(error(404, '答案不存在或无权采纳'))
    }
    return reply.send(success({ answer: accepted }))
  })

  // GET /asks/answer/related-questions - 相关问题列表(query: questionId)
  server.get('/asks/answer/related-questions', async (request, reply) => {
    const parsed = z
      .object({ questionId: z.uuid({ error: '无效的 questionId' }) })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const ask = await findAskById(parsed.data.questionId)
    if (!ask) {
      return reply.status(404).send(error(404, '问答不存在'))
    }
    const list = await dbRead
      .select()
      .from(asks)
      .where(
        and(
          sql`${asks.id} <> ${parsed.data.questionId}`,
          eq(asks.userId, ask.userId),
          eq(asks.status, 1),
        ),
      )
      .orderBy(desc(asks.createdAt))
      .limit(10)
    return reply.send(success({ list }))
  })

  // ===== 补建端点:圈子动态 =====

  // GET /circles/dynamic/list/by-ids - 按 ID 批量查询动态(query: ids)
  server.get('/circles/dynamic/list/by-ids', async (request, reply) => {
    const parsed = z.object({ ids: z.string().min(1, 'ids 不能为空') }).safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const ids = parsed.data.ids
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    if (ids.length === 0) {
      return reply.send(success({ list: [] }))
    }
    const list = await dbRead
      .select()
      .from(circlePosts)
      .where(and(inArray(circlePosts.id, ids), eq(circlePosts.status, 1)))
      .orderBy(desc(circlePosts.createdAt))
    return reply.send(success({ list }))
  })

  // GET /circles/member/dynamic/list - 当前用户的动态列表(分页)
  server.get('/circles/member/dynamic/list', async (request, reply) => {
    const parsed = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsed.data
    const userId = request.userId!
    const where = eq(circlePosts.userId, userId)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(circlePosts)
        .where(where)
        .orderBy(desc(circlePosts.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`COUNT(*)` })
        .from(circlePosts)
        .where(where),
    ])
    return reply.send(success({ list, total: Number(totalRows[0]?.count ?? 0), page, pageSize }))
  })

  // POST /circles/dynamic/like - 点赞动态(body: dynamicId,如已存在则取消)
  server.post('/circles/dynamic/like', async (request, reply) => {
    const body = z
      .object({ dynamicId: z.uuid({ error: '无效的 dynamicId' }) })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const dynamicId = body.data.dynamicId
    const post = await findPostById(dynamicId)
    if (!post) {
      return reply.status(404).send(error(404, '动态不存在'))
    }
    const userId = request.userId!
    const [existing] = await db
      .select()
      .from(circlePostLikes)
      .where(and(eq(circlePostLikes.postId, dynamicId), eq(circlePostLikes.userId, userId)))
      .limit(1)
    if (existing) {
      await db.delete(circlePostLikes).where(eq(circlePostLikes.id, existing.id))
      const changed = { likeCount: sql`GREATEST(${circlePosts.likeCount} - 1, 0)` }
      const [updated] = await db
        .update(circlePosts)
        .set({ ...changed, updatedAt: new Date() })
        .where(eq(circlePosts.id, dynamicId))
        .returning()
      return reply.send(success({ liked: false, likeCount: updated?.likeCount ?? 0 }))
    }
    await db.insert(circlePostLikes).values({ postId: dynamicId, userId })
    const changed = { likeCount: sql`${circlePosts.likeCount} + 1` }
    const [updated] = await db
      .update(circlePosts)
      .set({ ...changed, updatedAt: new Date() })
      .where(eq(circlePosts.id, dynamicId))
      .returning()
    return reply.send(success({ liked: true, likeCount: updated?.likeCount ?? post.likeCount + 1 }))
  })

  // DELETE /circles/dynamic/comment - 删除动态评论(query/body: commentId)
  server.delete('/circles/dynamic/comment', async (request, reply) => {
    const raw =
      (request.query as { commentId?: string } | undefined)?.commentId ??
      (request.body as { commentId?: string } | undefined)?.commentId
    const parsed = z
      .object({ commentId: z.uuid({ error: '无效的 commentId' }) })
      .safeParse({ commentId: raw })
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const commentId = parsed.data.commentId
    const userId = request.userId!
    const [existing] = await db
      .select()
      .from(circlePostComments)
      .where(eq(circlePostComments.id, commentId))
      .limit(1)
    if (!existing) {
      return reply.status(404).send(error(404, '评论不存在'))
    }
    if (existing.userId !== userId) {
      return reply.status(403).send(error(403, '只能删除自己的评论'))
    }
    const removed = await db
      .delete(circlePostComments)
      .where(eq(circlePostComments.id, commentId))
      .returning({ id: circlePostComments.id })
    await db
      .update(circlePosts)
      .set({ replyCount: sql`GREATEST(${circlePosts.replyCount} - 1, 0)`, updatedAt: new Date() })
      .where(eq(circlePosts.id, existing.postId))
    return reply.send(success({ id: commentId, deleted: removed.length > 0 }))
  })

  // POST /circles/dynamic/comment - 发表评论(body: dynamicId, content)
  // 与上方 DELETE 同族(数据源同一张 circle_post_comments);作者一律取令牌主体,
  // 昵称头像由库侧 join 派生,不信客户端自报(§5 认证不等于授权)。
  server.post('/circles/dynamic/comment', async (request, reply) => {
    const parsed = z
      .object({
        dynamicId: z.uuid({ error: '无效的 dynamicId' }),
        content: z.string().trim().min(1, '评论内容不能为空').max(2000, '评论内容过长'),
      })
      .safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const dynamicId = parsed.data.dynamicId
    const post = await findPostById(dynamicId)
    if (!post) return reply.status(404).send(error(404, '动态不存在'))

    const filtered = await sanitizeUgcInput(
      { content: parsed.data.content },
      {
        action: 'ugc.circle.comment.create',
        resourceType: 'circle_post',
        resourceId: dynamicId,
        userId: request.userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      },
    )
    if (!filtered.ok) return reply.status(400).send(error(400, '内容含违规词,评论失败'))

    const [created] = await db
      .insert(circlePostComments)
      .values({
        postId: dynamicId,
        userId: request.userId!,
        content: filtered.fields.content!.text,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '评论发表失败'))
    // 评论行已由上方 returning 确认落库 ⇒ replyCount +1 是真变化(非空写);
    // 守门 198 出口形态,展开名固定 changed。
    const changed = { replyCount: sql`${circlePosts.replyCount} + 1` }
    await db
      .update(circlePosts)
      .set({ ...changed, updatedAt: new Date() })
      .where(eq(circlePosts.id, dynamicId))

    const [me] = await dbRead
      .select({ nickname: users.nickname, avatar: users.avatar })
      .from(users)
      .where(eq(users.id, request.userId!))
      .limit(1)
    return reply.status(201).send(
      success({
        comment: commentRow({
          id: created.id,
          userId: created.userId,
          nickname: me?.nickname ?? '',
          avatar: me?.avatar ?? null,
          content: created.content,
          createdAt: created.createdAt,
          likes: created.likeCount,
        }),
      }),
    )
  })

  // GET /circles/dynamic/comments?dynamicId=&page=&pageSize= - 评论列表(带作者昵称头像)
  server.get('/circles/dynamic/comments', async (request, reply) => {
    const q = z
      .object({
        dynamicId: z.uuid({ error: '无效的 dynamicId' }),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(50).default(10),
      })
      .safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    const { dynamicId, page, pageSize } = q.data
    const where = and(eq(circlePostComments.postId, dynamicId), eq(circlePostComments.status, 1))
    const [rows, totalRows] = await Promise.all([
      dbRead
        .select({
          id: circlePostComments.id,
          userId: circlePostComments.userId,
          nickname: users.nickname,
          avatar: users.avatar,
          content: circlePostComments.content,
          createdAt: circlePostComments.createdAt,
          likes: circlePostComments.likeCount,
        })
        .from(circlePostComments)
        .leftJoin(users, eq(users.id, circlePostComments.userId))
        .where(where)
        .orderBy(desc(circlePostComments.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      dbRead
        .select({ count: sql<number>`COUNT(*)` })
        .from(circlePostComments)
        .where(where),
    ])
    return reply.send(
      success({
        list: rows.map(commentRow),
        total: Number(totalRows[0]?.count ?? 0),
        page,
        pageSize,
      }),
    )
  })
}

/** 评论出参归一:时间给 ISO 串、likes 用后端真值,小程序/RN 两端读同一形 */
function commentRow(r: {
  id: string
  userId: string
  nickname: string | null
  avatar: string | null
  content: string
  createdAt: Date
  likes: number
}) {
  return {
    id: r.id,
    userId: r.userId,
    nickname: r.nickname ?? '',
    avatar: r.avatar ?? undefined,
    content: r.content,
    createdAt: r.createdAt.toISOString(),
    likes: r.likes,
  }
}

export default asksRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
