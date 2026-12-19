// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { authenticate, checkAuth } from '../plugins/auth.js'
import {
  createInvitationCode,
  findInvitationCodesByUser,
  findInvitationByCode,
  findInviteesByUser,
  findActivities,
  findActivityBySlug,
  findActivityById,
  findJoinedActivityIds,
  joinActivity,
  leaveActivity,
  isActivityParticipant,
  findActivityParticipants,
  createActivity,
  updateActivity,
  deleteActivity,
  createCoupon,
  findCoupons,
  verifyCoupon,
} from '../db/promotion-queries.js'
import { signInRules } from '@ihui/database'
import { success, error } from '../utils/response.js'
import { registerCrud, fields } from './admin/_shared.js'

const ADMIN_ROLE_ID = 1
const ACTIVITY_STATUS = ['draft', 'published', 'ended'] as const
const COUPON_TYPE = ['fixed', 'percent'] as const

// =============================================================================
// Zod schemas
// =============================================================================

const createInvitationSchema = z.object({
  rewardInviter: z.number().int().min(0).optional(),
  rewardInvitee: z.number().int().min(0).optional(),
  expiresInDays: z.number().int().min(1).max(365).optional(),
})
import { buildResponseSchema, paginationQuerySchema } from '../utils/api-schemas.js'

const codeParamSchema = z.object({
  code: z.string().min(1, '邀请码不能为空').max(32),
})

const slugParamSchema = z.object({
  slug: z.string().min(1).max(128),
})

const idParamSchema = z.object({
  id: z.uuid({ error: '无效的 ID' }),
})

const listParticipantsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const createActivitySchema = z
  .object({
    title: z.string().min(1).max(128),
    slug: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[a-z0-9-]+$/i, 'slug 只能包含字母、数字和连字符'),
    description: z.string().optional(),
    banner: z.url().max(512).optional(),
    startAt: z.coerce.date().refine((d) => !isNaN(d.getTime()), '无效日期'),
    endAt: z.coerce.date().refine((d) => !isNaN(d.getTime()), '无效日期'),
    status: z.enum(ACTIVITY_STATUS).optional(),
    rules: z.unknown().optional(),
  })
  .refine((d) => d.endAt > d.startAt, { message: '结束时间必须晚于开始时间', path: ['endAt'] })

const updateActivitySchema = z
  .object({
    title: z.string().min(1).max(128).optional(),
    description: z.string().optional(),
    banner: z.url().max(512).optional(),
    startAt: z.coerce
      .date()
      .refine((d) => !isNaN(d.getTime()), '无效日期')
      .optional(),
    endAt: z.coerce
      .date()
      .refine((d) => !isNaN(d.getTime()), '无效日期')
      .optional(),
    status: z.enum(ACTIVITY_STATUS).optional(),
    rules: z.unknown().optional(),
  })
  .refine((d) => !(d.startAt && d.endAt) || d.endAt > d.startAt, {
    message: '结束时间必须晚于开始时间',
    path: ['endAt'],
  })

const listCouponsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const createCouponSchema = z
  .object({
    code: z.string().min(1).max(32),
    name: z.string().min(1).max(128),
    type: z.enum(COUPON_TYPE),
    value: z.number().int().min(0),
    minAmount: z.number().int().min(0).optional(),
    maxUses: z.number().int().min(0).nullable().optional(),
    startsAt: z.coerce.date().refine((d) => !isNaN(d.getTime()), '无效日期'),
    endsAt: z.coerce.date().refine((d) => !isNaN(d.getTime()), '无效日期'),
    isActive: z.boolean().optional(),
  })
  .refine((d) => d.endsAt > d.startsAt, { message: 'endsAt 必须晚于 startsAt', path: ['endsAt'] })

const verifyCouponSchema = z.object({
  code: z.string().min(1).max(32),
  amount: z.number().int().min(0),
})

// =============================================================================
// 公开 + 用户认证路由（前缀 /api）
// =============================================================================

export const promotionRoutes: FastifyPluginAsync = async (server) => {
  // POST /invitations - 需登录：生成邀请码
  server.post(
    '/invitations',
    {
      schema: {
        summary: '生成邀请码',
        tags: ['promotions'],
        body: {
          type: 'object',
          properties: {
            rewardInviter: { type: 'integer', minimum: 0, description: '邀请人奖励积分(可选)' },
            rewardInvitee: { type: 'integer', minimum: 0, description: '被邀请人奖励积分(可选)' },
            expiresInDays: {
              type: 'integer',
              minimum: 1,
              maximum: 365,
              description: '有效天数(可选)',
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
        },
      },
      config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const userId = request.userId!

      const parsed = createInvitationSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const invitation = await createInvitationCode({
        inviterId: userId,
        rewardInviter: parsed.data.rewardInviter,
        rewardInvitee: parsed.data.rewardInvitee,
        expiresInDays: parsed.data.expiresInDays,
      })
      return reply.status(201).send(success({ invitation }))
    },
  )

  // GET /invitations - 需登录：当前用户的邀请码列表
  server.get('/invitations', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const list = await findInvitationCodesByUser(userId)
    return reply.send(success({ list }))
  })

  // GET /invitations/invitees - 需登录：当前用户邀请的用户列表
  server.get('/invitations/invitees', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const list = await findInviteesByUser(userId)
    return reply.send(success({ list }))
  })

  // POST /invitations/:code/verify - 公开：验证邀请码
  server.post(
    '/invitations/:code/verify',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = codeParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const invitation = await findInvitationByCode(parsed.data.code)
      if (!invitation) {
        return reply.status(404).send(error(404, '邀请码不存在'))
      }

      let valid = true
      let reason: string | null = null
      if (invitation.status !== 'unused') {
        valid = false
        reason = `邀请码状态为 ${invitation.status}`
      } else if (invitation.expiresAt && invitation.expiresAt < new Date()) {
        valid = false
        reason = '邀请码已过期'
      }

      return reply.send(
        success({
          valid,
          reason,
          rewardInviter: invitation.rewardInviter,
          rewardInvitee: invitation.rewardInvitee,
        }),
      )
    },
  )

  // GET /activities - 公开：活动列表（只返回 published 且在有效期内）
  server.get(
    '/activities',
    {
      schema: {
        summary: '活动列表',
        tags: ['promotions'],
        querystring: {
          type: 'object',
          properties: {
            ...paginationQuerySchema,
          },
        },
        response: buildResponseSchema(),
      },
    },
    async (request, reply) => {
      const list = await findActivities()
      // 回填 joined:未登录恒 false(列表本身公开)。不回填的话已报名用户在列表上只会看到
      // 「立即参与」,点下去拿 409,而「取消报名」在列表永远不可达。
      const joinedIds = request.userId
        ? await findJoinedActivityIds(request.userId)
        : new Set<string>()
      return reply.send(
        success({
          list: list.map((activity) => ({ ...activity, joined: joinedIds.has(activity.id) })),
        }),
      )
    },
  )

  // GET /activities/:slug - 公开：活动详情
  server.get('/activities/:slug', async (request, reply) => {
    const parsed = slugParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const activity = await findActivityBySlug(parsed.data.slug)
    if (!activity) {
      return reply.status(404).send(error(404, '活动不存在'))
    }
    // joined:前端据此决定显示「报名」还是「取消报名」。原先详情里没有这个字段 ⇒
    // 已报名用户重进页面仍看到「立即报名」,点下去拿到 409「已参与该活动」,
    // 而「取消报名」入口永远不可达。未登录访问一律 false(详情本身是公开的)。
    const joined = request.userId ? await isActivityParticipant(activity.id, request.userId) : false
    return reply.send(success({ activity: { ...activity, joined } }))
  })

  // POST /activities/:id/join - 需登录：参与活动
  server.post(
    '/activities/:id/join',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const userId = request.userId!

      const parsed = idParamSchema.safeParse(request.params)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const activity = await findActivityById(parsed.data.id)
      if (!activity) {
        return reply.status(404).send(error(404, '活动不存在'))
      }
      const now = new Date()
      if (activity.status !== 'published' || now < activity.startAt || now > activity.endAt) {
        return reply.status(400).send(error(400, '活动不在可参与状态'))
      }

      const participant = await joinActivity(activity.id, userId)
      if (!participant) {
        return reply.status(409).send(error(409, '已参与该活动'))
      }
      return reply.status(201).send(success({ participant }))
    },
  )

  // DELETE /activities/:id/join - 需登录：取消参与
  server.delete('/activities/:id/join', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!

    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const ok = await leaveActivity(parsed.data.id, userId)
    if (!ok) {
      return reply.status(404).send(error(404, '未参与该活动'))
    }
    return reply.send(success({ ok: true }))
  })

  // GET /activities/:id/participants - 需登录：活动参与者列表（分页，admin 可查全部）
  server.get('/activities/:id/participants', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const roleId = request.jwtPayload?.roleId ?? 0

    const idParsed = idParamSchema.safeParse(request.params)
    const qParsed = listParticipantsQuerySchema.safeParse(request.query)
    if (!idParsed.success) {
      return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
    }
    if (!qParsed.success) {
      return reply.status(400).send(error(400, qParsed.error.issues[0]?.message ?? '参数错误'))
    }

    const activity = await findActivityById(idParsed.data.id)
    if (!activity) {
      return reply.status(404).send(error(404, '活动不存在'))
    }
    // 非 admin 只能查看 published 且在有效期内的活动
    const now = new Date()
    if (
      roleId < ADMIN_ROLE_ID &&
      (activity.status !== 'published' || now < activity.startAt || now > activity.endAt)
    ) {
      return reply.status(403).send(error(403, '无权查看该活动参与者'))
    }

    const { page, pageSize } = qParsed.data
    const { list, total } = await findActivityParticipants(activity.id, page, pageSize)
    return reply.send(success({ list, total, page, pageSize }))
  })

  // POST /coupons/verify - 需登录：验证优惠券码（返回折扣金额）
  server.post(
    '/coupons/verify',
    {
      schema: {
        summary: '验证优惠券码',
        tags: ['promotions'],
        body: {
          type: 'object',
          properties: {
            code: { type: 'string', description: '优惠券码' },
            amount: { type: 'number', description: '订单金额' },
          },
        },
        response: buildResponseSchema(400, 401),
      },
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return

      const parsed = verifyCouponSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      const result = await verifyCoupon(parsed.data.code, parsed.data.amount)
      if (!result.valid) {
        return reply.send(success({ valid: false, reason: result.reason, discountAmount: 0 }))
      }
      return reply.send(
        success({
          valid: true,
          coupon: result.coupon,
          discountAmount: result.discountAmount,
          finalAmount: Math.max(0, parsed.data.amount - result.discountAmount),
        }),
      )
    },
  )
}

// =============================================================================
// 管理员路由（前缀 /api/admin）
// =============================================================================

export const adminPromotionRoutes: FastifyPluginAsync = async (server) => {
  // 统一 admin 鉴权
  server.addHook('preHandler', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await authenticate(request)
    } catch (e) {
      const statusCode = (e as Error & { statusCode?: number }).statusCode ?? 401
      const message = (e as Error).message || '操作失败,请稍后重试'
      return reply.status(statusCode).send(error(statusCode, message))
    }
    const roleId = request.jwtPayload?.roleId ?? 0
    if (roleId < ADMIN_ROLE_ID) {
      return reply.status(403).send(error(403, '需要管理员权限'))
    }
  })

  // POST /activities - 创建活动
  server.post(
    '/activities',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = createActivitySchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        const activity = await createActivity({
          title: parsed.data.title,
          slug: parsed.data.slug,
          description: parsed.data.description,
          banner: parsed.data.banner,
          startAt: parsed.data.startAt,
          endAt: parsed.data.endAt,
          status: parsed.data.status,
          rules: parsed.data.rules,
        })
        return reply.status(201).send(success({ activity }))
      } catch (e) {
        const msg = (e as Error).message
        if (msg.includes('unique') || msg.includes('duplicate')) {
          return reply.status(409).send(error(409, 'slug 已存在'))
        }
        throw e
      }
    },
  )

  // PATCH /activities/:id - 更新活动
  server.patch('/activities/:id', async (request, reply) => {
    const idParsed = idParamSchema.safeParse(request.params)
    if (!idParsed.success) {
      return reply.status(400).send(error(400, idParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const parsed = updateActivitySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const existing = await findActivityById(idParsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '活动不存在'))
    }

    if (!parsed.data.endAt && !existing.endAt) {
      return reply.status(400).send(error(400, '请填写活动结束时间'))
    }
    const nextStartAt = parsed.data.startAt ?? existing.startAt
    const nextEndAt = parsed.data.endAt ?? existing.endAt
    if (new Date(nextEndAt).getTime() <= new Date(nextStartAt).getTime()) {
      return reply.status(400).send(error(400, '结束时间必须晚于开始时间'))
    }

    const activity = await updateActivity(idParsed.data.id, {
      title: parsed.data.title,
      description: parsed.data.description,
      banner: parsed.data.banner,
      startAt: parsed.data.startAt,
      endAt: parsed.data.endAt,
      status: parsed.data.status,
      rules: parsed.data.rules,
    })
    return reply.send(success({ activity }))
  })

  // DELETE /activities/:id - 删除活动
  server.delete('/activities/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    const existing = await findActivityById(parsed.data.id)
    if (!existing) {
      return reply.status(404).send(error(404, '活动不存在'))
    }
    await deleteActivity(parsed.data.id)
    return reply.send(success({ ok: true }))
  })

  // POST /coupons - 创建优惠券
  server.post(
    '/coupons',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const parsed = createCouponSchema.safeParse(request.body)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }

      try {
        const coupon = await createCoupon({
          code: parsed.data.code,
          name: parsed.data.name,
          type: parsed.data.type,
          value: parsed.data.value,
          minAmount: parsed.data.minAmount,
          maxUses: parsed.data.maxUses ?? null,
          startsAt: parsed.data.startsAt,
          endsAt: parsed.data.endsAt,
          isActive: parsed.data.isActive,
        })
        return reply.status(201).send(success({ coupon }))
      } catch (e) {
        const msg = (e as Error).message
        if (msg.includes('unique') || msg.includes('duplicate')) {
          return reply.status(409).send(error(409, '优惠券码已存在'))
        }
        throw e
      }
    },
  )

  // GET /coupons - 优惠券列表
  server.get(
    '/coupons',
    {
      schema: {
        summary: '优惠券列表',
        tags: ['promotions'],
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
      const parsed = listCouponsQuerySchema.safeParse(request.query)
      if (!parsed.success) {
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      }
      const { page, pageSize } = parsed.data
      const { list, total } = await findCoupons(page, pageSize)
      return reply.send(success({ list, total, page, pageSize }))
    },
  )

  // 签到规则管理(2026-09-17,4-4-13):registerCrud 统一 CRUD
  // GET list(search 按名称)/GET :id/POST/PUT :id/DELETE :id/DELETE batch
  // DB sign_in_rules.status 整数(1=启用 0=禁用),前端表单直传 1|0
  registerCrud(server, '/promotions/signin-rules', signInRules, {
    searchField: signInRules.name,
    map: fields({
      name: 'string',
      consecutiveDays: 'number',
      rewardPoints: 'number',
      extraReward: 'json',
      status: 'number',
    }),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
