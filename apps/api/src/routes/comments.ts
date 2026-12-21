// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate } from '../plugins/auth.js'
import {
  findComments,
  createComment,
  findCommentById,
  updateComment,
  softDeleteComment,
  likeComment,
  unlikeComment,
  findReplies,
  createFeedback,
  findFeedbacksByUser,
  findFeedbackById,
  findAllFeedbacksForAdmin,
  updateFeedback,
  rateFeedback,
  deleteFeedback,
} from '../db/comment-queries.js'
import { success, error, emptyToUndefined } from '../utils/response.js'
import { sanitizeUgcInput } from '../db/sensitive-words-queries.js'
import {
  FEEDBACK_TICKET_PRIORITIES,
  FEEDBACK_TICKET_STATUSES,
  FEEDBACK_TICKET_TYPES,
} from '@ihui/types'

const ADMIN_ROLE_ID = 1

const RESOURCE_TYPES = ['project', 'file', 'doc', 'post'] as const
const FEEDBACK_TYPES = FEEDBACK_TICKET_TYPES
const FEEDBACK_STATUSES = FEEDBACK_TICKET_STATUSES
const FEEDBACK_PRIORITIES = FEEDBACK_TICKET_PRIORITIES

// =============================================================================
// Zod schemas
// =============================================================================

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}
import { buildResponseSchema, paginationQuerySchema } from '../utils/api-schemas.js'

const listCommentsQuery = z.object({
  ...paginationQuery,
  resourceType: z.enum(RESOURCE_TYPES),
  resourceId: z.string().min(1).max(128),
  parentId: z.transform(emptyToUndefined).pipe(z.uuid().optional()),
})

const createCommentSchema = z.object({
  resourceType: z.enum(RESOURCE_TYPES),
  resourceId: z.string().min(1).max(128),
  parentId: z.uuid().optional().nullable(),
  content: z.string().min(1, '内容不能为空').max(5000, '内容过长'),
  mentions: z.array(z.uuid()).max(50).optional(),
})

const updateCommentSchema = z.object({
  content: z.string().min(1, '内容不能为空').max(5000, '内容过长'),
})

const idParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) })

const paginationOnlyQuery = z.object(paginationQuery)

const createFeedbackSchema = z.object({
  type: z.enum(FEEDBACK_TYPES),
  title: z.string().min(1, '标题不能为空').max(255),
  content: z.string().min(1, '内容不能为空').max(10000),
  contact: z.string().max(255).optional().nullable(),
})

const adminListFeedbacksQuery = z.object({
  ...paginationQuery,
  type: z.transform(emptyToUndefined).pipe(z.enum(FEEDBACK_TYPES).optional()),
  status: z.transform(emptyToUndefined).pipe(z.enum(FEEDBACK_STATUSES).optional()),
})

const adminUpdateFeedbackSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES).optional(),
  priority: z.enum(FEEDBACK_PRIORITIES).optional(),
  adminReply: z.string().max(10000).optional().nullable(),
})

// =============================================================================
// 评论创建守卫(F-479:正文路由与 /interactions/comment 别名层共用同一份判据)
// =============================================================================

export interface GuardedCommentInput {
  userId: string
  resourceType: string
  resourceId: string
  parentId?: string | null
  content: string
  mentions?: string[] | null
  ip?: string
  userAgent?: string
}

export type GuardedCommentResult =
  | { ok: true; comment: Awaited<ReturnType<typeof createComment>> }
  | { ok: false; status: 400 | 404; message: string }

/**
 * 父评论存在/同资源校验 + 敏感词过滤 + 落库。别名入口与正文入口都只走这一处,
 * 避免两套判据漂移(只做参数/响应适配的路由层不得绕开合规闸门)。
 */
export async function createGuardedComment(
  input: GuardedCommentInput,
): Promise<GuardedCommentResult> {
  const parentId = input.parentId ?? null
  if (parentId) {
    const parent = await findCommentById(parentId)
    if (!parent) {
      return { ok: false, status: 404, message: '父评论不存在' }
    }
    if (parent.resourceType !== input.resourceType || parent.resourceId !== input.resourceId) {
      return { ok: false, status: 400, message: '父评论资源不匹配' }
    }
  }
  // P0 合规:评论内容敏感词过滤
  const cf = await sanitizeUgcInput(
    { content: input.content },
    {
      action: 'ugc.comment.create',
      resourceType: 'comment',
      userId: input.userId,
      ip: input.ip,
      userAgent: input.userAgent,
    },
  )
  if (!cf.ok) {
    return { ok: false, status: 400, message: '评论含违规词,提交失败' }
  }
  const comment = await createComment({
    userId: input.userId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    parentId,
    content: cf.fields.content!.text,
    mentions: input.mentions ?? null,
  })
  return { ok: true, comment }
}

// =============================================================================
// 路由
// =============================================================================

export const commentRoutes: FastifyPluginAsync = async (server) => {
  // 统一鉴权：所有 comments / feedbacks 路由均需登录
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
  })

  // ===== Comments =====

  // GET /comments - 评论列表（顶级或某父的子评论），带 repliesCount / likeCount / likedByMe
  server.get(
    '/comments',
    {
      schema: {
        summary: '评论列表',
        tags: ['comments'],
        querystring: {
          type: 'object',
          properties: {
            resourceType: { type: 'string', description: '资源类型(project/file/doc/post)' },
            resourceId: { type: 'string', description: '资源 ID' },
            parentId: { type: 'string', description: '父评论 ID(可选,查询子评论)' },
            ...paginationQuerySchema,
          },
        },
        response: buildResponseSchema(400, 401),
      },
    },
    async (request, reply) => {
      const query = request.query as Record<string, string | undefined>
      const topicType = query.topicType
      const topicId = query.topicId
      if (topicType && topicId) {
        const page = Math.max(1, Math.floor(Number(query.page) || 1))
        const pageSize = Math.min(100, Math.max(1, Math.floor(Number(query.pageSize) || 20)))
        const parentId = query.parentId
        const { list, total } = await findComments({
          resourceType: topicType,
          resourceId: topicId,
          parentId: parentId ?? null,
          page,
          pageSize,
          currentUserId: request.userId,
        })
        return reply.send(success({ list, total, page, pageSize }))
      }
      const parsed = listCommentsQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize, resourceType, resourceId, parentId } = parsed.data
      const { list, total } = await findComments({
        resourceType,
        resourceId,
        parentId: parentId ?? null,
        page,
        pageSize,
        currentUserId: request.userId,
      })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /comments/mine - 我的评论(顶级 + 回复,按时间倒序)
  // 主体取自令牌(§5 认证不等于授权):这条面不接受客户端自报 authorId,
  // 否则它就成了"看任意用户评论"的公开口子。web /user/comment 与 /comments 两页都打它。
  server.get(
    '/comments/mine',
    {
      schema: {
        summary: '我的评论列表',
        tags: ['comments'],
        querystring: {
          type: 'object',
          properties: { ...paginationQuerySchema },
        },
        response: buildResponseSchema(401),
      },
    },
    async (request, reply) => {
      const q = request.query as Record<string, string | undefined>
      const page = Math.max(1, Math.floor(Number(q.page) || 1))
      const pageSize = Math.min(100, Math.max(1, Math.floor(Number(q.pageSize) || 20)))
      const { list, total } = await findComments({
        authorId: request.userId!,
        currentUserId: request.userId,
        anyDepth: true,
        page,
        pageSize,
      })
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // POST /comments - 创建评论
  server.post(
    '/comments',
    {
      schema: {
        summary: '创建评论',
        tags: ['comments'],
        body: {
          type: 'object',
          properties: {
            resourceType: { type: 'string', description: '资源类型(project/file/doc/post)' },
            resourceId: { type: 'string', description: '资源 ID' },
            parentId: { type: 'string', description: '父评论 ID(可选)' },
            content: { type: 'string', description: '评论内容' },
            mentions: {
              type: 'array',
              items: { type: 'string' },
              description: '@用户 ID 列表(可选)',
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
          404: {
            type: 'object',
            properties: { code: { type: 'number' }, message: { type: 'string' } },
          },
        },
      },
    },
    async (request, reply) => {
      const body = request.body as Record<string, unknown> | null
      if (
        body &&
        typeof body.topicType === 'string' &&
        typeof body.topicId === 'string' &&
        typeof body.content === 'string' &&
        body.content.length > 0
      ) {
        const resourceType = body.topicType
        const resourceId = body.topicId
        const content = body.content
        const parentId = typeof body.parentId === 'string' ? body.parentId : null
        const mentions = Array.isArray(body.mentions)
          ? (body.mentions.filter((m) => typeof m === 'string') as string[])
          : null
        const result = await createGuardedComment({
          userId: request.userId!,
          resourceType,
          resourceId,
          parentId,
          content,
          mentions,
          ip: request.ip,
          userAgent: request.headers['user-agent'] as string | undefined,
        })
        if (!result.ok) {
          return reply.status(result.status).send(error(result.status, result.message))
        }
        return reply.status(201).send(success({ comment: result.comment }))
      }
      const parsed = createCommentSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { resourceType, resourceId, parentId, content, mentions } = parsed.data
      const result = await createGuardedComment({
        userId: request.userId!,
        resourceType,
        resourceId,
        parentId,
        content,
        mentions,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      })
      if (!result.ok) {
        return reply.status(result.status).send(error(result.status, result.message))
      }
      return reply.status(201).send(success({ comment: result.comment }))
    },
  )

  // GET /comments/:id - 单条评论详情
  server.get('/comments/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const comment = await findCommentById(parsed.data.id, request.userId)
    if (!comment) {
      return reply.status(404).send(error(404, '评论不存在'))
    }
    return reply.send(success({ comment }))
  })

  // PATCH /comments/:id - 编辑评论（仅本人，且未删除）
  server.patch('/comments/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = updateCommentSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findCommentById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '评论不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '只能编辑自己的评论'))
    }
    if (existing.isDeleted) {
      return reply.status(400).send(error(400, '已删除的评论无法编辑'))
    }
    // P0 合规:编辑评论过滤
    const cf = await sanitizeUgcInput(
      { content: body.data.content },
      {
        action: 'ugc.comment.update',
        resourceType: 'comment',
        resourceId: parsed.data.id,
        userId: request.userId,
        ip: request.ip,
        userAgent: request.headers['user-agent'] as string | undefined,
      },
    )
    if (!cf.ok) {
      return reply.status(400).send(error(400, '评论含违规词,编辑失败'))
    }
    const updated = await updateComment(parsed.data.id, request.userId!, cf.fields.content!.text)
    return reply.send(success({ comment: updated }))
  })

  // DELETE /comments/:id - 软删除评论（仅本人或 admin）
  server.delete('/comments/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findCommentById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '评论不存在'))
    }
    const roleId = request.jwtPayload?.roleId ?? 0
    if (existing.userId !== request.userId && roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '无权删除该评论'))
    }
    if (existing.isDeleted) {
      return reply.send(success({ id: parsed.data.id, isDeleted: true }))
    }
    await softDeleteComment(parsed.data.id)
    return reply.send(success({ id: parsed.data.id, isDeleted: true }))
  })

  // POST /comments/:id/like - 点赞（幂等）
  server.post('/comments/:id/like', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findCommentById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '评论不存在'))
    }
    await likeComment(parsed.data.id, request.userId!)
    return reply.status(201).send(success({ liked: true }))
  })

  // DELETE /comments/:id/like - 取消点赞
  server.delete('/comments/:id/like', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    await unlikeComment(parsed.data.id, request.userId!)
    return reply.send(success({ liked: false }))
  })

  // GET /comments/:id/replies - 回复列表（分页，时间正序）
  server.get('/comments/:id/replies', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const parsedQ = paginationOnlyQuery.safeParse(request.query)
    if (!parsedQ.success) {
      return reply.status(400).send(error(400, parsedQ.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize } = parsedQ.data
    const parent = await findCommentById(parsed.data.id)
    if (!parent) {
      return reply.status(404).send(error(404, '评论不存在'))
    }
    const { list, total } = await findReplies(parsed.data.id, {
      page,
      pageSize,
      currentUserId: request.userId,
    })
    return reply.send(success({ list, total, page, pageSize }))
  })

  // ===== Feedbacks =====

  // POST /feedbacks - 提交反馈
  server.post(
    '/feedbacks',
    {
      schema: {
        summary: '提交反馈',
        tags: ['comments'],
        body: {
          type: 'object',
          properties: {
            type: { type: 'string', description: '反馈类型(bug/feature/improvement/other)' },
            title: { type: 'string', description: '标题' },
            content: { type: 'string', description: '内容' },
            contact: { type: 'string', description: '联系方式(可选)' },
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
      const parsed = createFeedbackSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { type, title, content, contact } = parsed.data
      // P0 合规:反馈内容敏感词过滤
      const cf = await sanitizeUgcInput(
        { title, content },
        {
          action: 'ugc.feedback.create',
          resourceType: 'feedback',
          userId: request.userId,
          ip: request.ip,
          userAgent: request.headers['user-agent'] as string | undefined,
        },
      )
      if (!cf.ok) {
        return reply.status(400).send(error(400, '反馈含违规词,提交失败'))
      }
      const feedback = await createFeedback({
        userId: request.userId!,
        type,
        title: cf.fields.title!.text,
        content: cf.fields.content!.text,
        contact,
      })
      return reply.status(201).send(success({ feedback }))
    },
  )

  // GET /feedbacks - 当前用户反馈列表（分页）
  server.get(
    '/feedbacks',
    {
      schema: {
        summary: '反馈列表',
        tags: ['comments'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
          },
        },
        response: buildResponseSchema(400, 401, 403),
      },
    },
    async (request, reply) => {
      const parsed = paginationOnlyQuery.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize } = parsed.data
      const { list, total } = await findFeedbacksByUser(request.userId!, page, pageSize)
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // GET /feedbacks/:id - 反馈详情（仅本人或 admin）
  server.get('/feedbacks/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const feedback = await findFeedbackById(parsed.data.id)
    if (!feedback) {
      return reply.status(404).send(error(404, '反馈不存在'))
    }
    const roleId = request.jwtPayload?.roleId ?? 0
    if (feedback.userId !== request.userId && roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '无权查看该反馈'))
    }
    return reply.send(success({ feedback }))
  })

  // POST /feedbacks/:id/reply - 用户补充回复（追加到 adminReply 字段或更新 status）
  server.post('/feedbacks/:id/reply', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z.object({ reply: z.string().min(1).max(2000) }).safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findFeedbackById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '反馈不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '无权回复该反馈'))
    }
    const updated = await updateFeedback(parsed.data.id, {
      adminReply: body.data.reply,
      status: 'reviewing',
    })
    return reply.send(success({ feedback: updated }))
  })

  // PUT /feedbacks/:id/status - 用户更新反馈状态（如关闭）
  server.put('/feedbacks/:id/status', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z
      .object({ status: z.enum(['pending', 'reviewing', 'resolved', 'closed']) })
      .safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findFeedbackById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '反馈不存在'))
    }
    const roleId = request.jwtPayload?.roleId ?? 0
    if (existing.userId !== request.userId && roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '无权更新该反馈'))
    }
    const updated = await updateFeedback(parsed.data.id, { status: body.data.status })
    return reply.send(success({ feedback: updated }))
  })

  // POST /feedbacks/:id/rate - 用户对反馈处理结果评价（1-5 分）
  // 对应旧架构 server/app/api/v1/feedback/feedback.py 的 POST /{fid}/rate
  server.post('/feedbacks/:id/rate', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = z.object({ rating: z.number().int().min(1).max(5) }).safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findFeedbackById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '反馈不存在'))
    }
    if (existing.userId !== request.userId) {
      return reply.status(403).send(error(403, '无权评价该反馈'))
    }
    const updated = await rateFeedback(parsed.data.id, body.data.rating)
    return reply.send(success({ feedback: updated }))
  })

  // ===== Admin: Feedbacks =====

  // GET /admin/feedbacks - 管理员分页查询所有反馈（支持 type/status 筛选）
  server.get('/admin/feedbacks', async (request, reply) => {
    const roleId = request.jwtPayload?.roleId ?? 0
    if (roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '需要管理员权限'))
    }
    const parsed = adminListFeedbacksQuery.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, type, status } = parsed.data
    const { list, total } = await findAllFeedbacksForAdmin(page, pageSize, { type, status })
    return reply.send(success({ list, total, page, pageSize }))
  })

  // PATCH /admin/feedbacks/:id - 管理员更新反馈状态/优先级/回复
  server.patch('/admin/feedbacks/:id', async (request, reply) => {
    const roleId = request.jwtPayload?.roleId ?? 0
    if (roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '需要管理员权限'))
    }
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = adminUpdateFeedbackSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findFeedbackById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '反馈不存在'))
    }
    const updated = await updateFeedback(parsed.data.id, body.data)
    return reply.send(success({ feedback: updated }))
  })

  // POST /admin/feedbacks - 管理员创建反馈
  server.post('/admin/feedbacks', async (request, reply) => {
    const roleId = request.jwtPayload?.roleId ?? 0
    if (roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '需要管理员权限'))
    }
    const parsed = createFeedbackSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const feedback = await createFeedback({ ...parsed.data, userId: request.userId! })
    return reply.status(201).send(success({ feedback }))
  })

  // DELETE /admin/feedbacks/:id - 管理员删除反馈
  server.delete('/admin/feedbacks/:id', async (request, reply) => {
    const roleId = request.jwtPayload?.roleId ?? 0
    if (roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '需要管理员权限'))
    }
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await findFeedbackById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '反馈不存在'))
    }
    const removed = await deleteFeedback(parsed.data.id)
    return reply.send(success({ id: parsed.data.id, deleted: removed.length > 0 }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
