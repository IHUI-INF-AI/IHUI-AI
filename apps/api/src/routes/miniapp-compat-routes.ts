// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序兼容路由(2026-07-24 立,2026-07-26 真实化 /learn/* + /study/*)
 *
 * 2026-08-31 剩余空桩真实化:
 *  - /model/chat POST、/model/chat/:id DELETE、/aigc/publish、/ai/kling/image、
 *    /workflows/n8n* 接入真实逻辑(复用主路由/真实表)
 *  - 无真实实现的桩(/distribution/wx-code、/agent/creation/share、/settings/cache/*)
 *    保留但响应带 notAvailable: true 标记,不再返回裸空结构
 *
 * 背景:小程序端调用了大量后端缺失的端点,导致 Taro.request fail 弹"网络异常"toast。
 * 本文件补建 49 个端点,其中大部分已接入真实表 CRUD,
 * 其余保持空数据桩避免 404。
 *
 * 设计原则:
 *  - 大部分端点无需鉴权(公开空桩),/agents/* /distribution/* /agent/* /chat/* /token/* /messages/* 需 checkAuth
 *  - 写操作(POST/PUT/DELETE)需 checkAuth,读操作公开
 *  - 响应格式统一 { code, message, data }
 *  - 真实化端点接入 packages/database 真实表:
 *    lessons / lessonChapters / lessonChapterSections / comments / lessonRecords / lessonRecordLogs / lessonSignUps
 */
import type { FastifyPluginAsync, FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { eq, and, or, desc, asc, sql, ilike, gte, lt } from 'drizzle-orm' // 新增 gte/lt(2026-07-26 /study/calendar 范围查询)
import { success, error } from '../utils/response.js'
import { checkAuth } from '../plugins/auth.js'
import { requireAdmin } from '../plugins/require-permission.js'
// 绑定手机/邮箱要在写库前消费验证码(与 auth-extended 的 /auth/change-phone/confirm 同一份验证码存储)
import { verifyCode } from '../utils/code-store.js'
import { db, dbRead } from '../db/index.js'
import { findMessagesBetween, markMessagesReadWithPeer } from '../db/notification-queries.js'
import { deductToken } from '../db/commission-queries.js'
import { syncAgentBuyToSettlement } from '../services/settlement-service.js'
import {
  findPublishedVideoFeed,
  findLatestStudyPlanId,
  findSignUp,
  signUpLesson,
} from '../db/learn-queries.js'
import { createOrder, cancelOrder } from '../db/order-queries.js'
import { updateOrderStatus } from '../db/payment-queries.js'
import { buildSignedVideoUrl } from '../services/video-sign.js'
import { USER_PREFERENCE_GROUPS } from '../db/user-preferences-queries.js'
import {
  lessons,
  lessonChapters,
  lessonChapterSections,
  lessonRecords,
  lessonRecordLogs,
  lessonSignUps,
  comments,
  users,
  userAuthInfo,
  feedbacks,
  messages,
  userPreferences,
  agents,
  agentCategories,
  agentThumbs,
  agentCollects,
  agentUseDetails,
  zhsUserAgentContext,
  zhsAgentBuy,
  zhsAiUserModelChatHistory,
  userMargins,
  tokenFlows,
  commissionFlows,
  withdrawalFlows,
  newsArticles,
  orders,
  aiGcContent,
  studyPlans,
  studyPosts,
  learnCategories,
} from '@ihui/database'
import { formatMediaTime } from '@ihui/shared'
import { hashPassword, verifyPassword } from '../utils/password-crypto.js'
// DB-35:phone/email 列存密文;绑定/换绑的占用检查走 lookup 盲索引,写入加密+维护 lookup
import { contactWritePair, hashUserContact, normalizeUserContact } from '../utils/user-contact.js'
import { ensureSafeFetchUrl, safeFetch } from '../utils/ssrf-guard.js'
import { isUuidString } from '../utils/uuid.js'

// F-167:购买/续费时长必须有上限,否则客户端可用超大 duration 换算出极远的 expiresAt。
const MAX_AGENT_DURATION_DAYS = 3650

/**
 * 内部路由转发:通过 server.inject 复用同进程已注册的主路由
 * (如 /api/ai/chat、/api/chat/kling/image/generate、/agentZhsApi/n8n/addAgent),
 * 非跨进程 HTTP 自调用;鉴权头透传,由主路由完成参数校验与鉴权。
 * 与 ai-frontend-routes.ts 的 proxyToSelfApi 同模式。
 */
async function proxyToMainRoute(
  server: FastifyInstance,
  method: 'GET' | 'POST',
  path: string,
  request: FastifyRequest,
  reply: FastifyReply,
  body?: unknown,
) {
  try {
    const injectOpts: {
      method: 'GET' | 'POST'
      url: string
      headers: Record<string, string>
      payload?: string
    } = {
      method,
      url: path,
      headers: { authorization: request.headers.authorization ?? '' },
    }
    if (method === 'POST' && body !== undefined) {
      injectOpts.payload = JSON.stringify(body)
      injectOpts.headers['content-type'] = 'application/json'
    }
    const res = await server.inject(injectOpts)
    return reply.code(res.statusCode).send(res.json())
  } catch (e) {
    request.log.error(e)
    return reply.status(502).send(error(502, `内部路由调用异常: ${(e as Error).message}`))
  }
}

/** 分页查询参数(/agents/* + /agent/* + /agents/charge/* 真实化端点共享) */
const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

// =============================================================================
// Zod schemas(仅 /learn/* + /study/* 真实化端点使用)
// =============================================================================

const idParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) })

const createGroupSchema = z.object({
  title: z.string().min(1).max(200),
  intro: z.string().nullable().optional(),
  coverImage: z.string().max(512).nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
})

const updateCourseSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  intro: z.string().nullable().optional(),
  coverImage: z.string().max(512).nullable().optional(),
  categoryId: z.uuid().nullable().optional(),
  lecturerName: z.string().max(100).nullable().optional(),
  price: z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, '价格格式错误')
    .optional(),
  isFree: z.boolean().optional(),
  sort: z.number().int().min(0).optional(),
})

const createVideoSchema = z.object({
  chapterId: z.uuid({ error: '无效的章节 ID' }),
  title: z.string().min(1).max(200),
  content: z.string().nullable().optional(),
  videoUrl: z.string().max(512).nullable().optional(),
  duration: z.number().int().min(0).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isFree: z.boolean().optional(),
})

const updateVideoSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  content: z.string().nullable().optional(),
  videoUrl: z.string().max(512).nullable().optional(),
  duration: z.number().int().min(0).optional(),
  sortOrder: z.number().int().min(0).optional(),
  isFree: z.boolean().optional(),
})

const videoCommentsQuerySchema = z.object({
  videoId: z.uuid({ error: '无效的视频 ID' }),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const createVideoCommentSchema = z.object({
  videoId: z.uuid({ error: '无效的视频 ID' }),
  content: z.string().min(1).max(5000),
  parentId: z.uuid().nullable().optional(),
})

const videoLogSchema = z.object({
  videoId: z.uuid().nullable().optional(),
  lessonId: z.uuid().nullable().optional(),
  position: z.number().int().min(0).optional(),
  duration: z.number().int().min(0).optional(),
  action: z.string().max(20).optional(),
})

const studyGroupsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(200).optional(),
})

/**
 * GET /study/videos 查询参数。
 *
 * `category` 收的是**课程分类 UUID**;RN 端的「赛道」胶囊目前是静态占位
 * (apps/mobile-rn StudyIndexScreen 的 TRACK_CATEGORIES 写死 all/douyin/private/…),
 * 与 learn_categories 表没有对应关系。为免一次点胶囊就 400 把整个视频页打死,
 * 非 UUID 的取值在路由层归一为「不按分类过滤」,而不是报错也不是伪造匹配。
 * 补齐胶囊与分类表的映射属另一个议题(需要 learn_categories 落数据)。
 */
const studyVideosQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().max(200).optional(),
  category: z.string().max(100).optional(),
})

/** UUID 判定:与 plugins/tenant.ts 的租户 id 探测同一套形状 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const rankingQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
})

// /study/* 鉴权版端点(2026-07-26 真实化)
const studySigninSchema = z.object({
  lessonId: z.uuid({ error: '无效的课程 ID' }),
})

const studyClockinSchema = z.object({
  lessonId: z.uuid({ error: '无效的课程 ID' }),
  duration: z.number().int().min(0),
  content: z.string().max(5000).optional(),
})

const studyProgressSchema = z.object({
  lessonId: z.uuid({ error: '无效的课程 ID' }),
  chapterId: z.uuid().optional(),
  sectionId: z.uuid().optional(),
  position: z.number().int().min(0),
  duration: z.number().int().min(0),
})

const studyShareSchema = z.object({
  lessonId: z.uuid({ error: '无效的课程 ID' }),
  platform: z.enum(['wechat', 'moments', 'link']).default('link'),
})

// /study/plan POST + /study/publish POST(2026-09-30 真实化,study_plans / study_posts 表)
const studyPlanCreateSchema = z.strictObject({
  title: z.string().min(1, '标题不能为空').max(100),
  target: z.coerce.number().int().min(1, '目标至少 1 分钟').max(1440).default(30),
})

const studyPublishSchema = z.strictObject({
  title: z.string().min(1, '标题不能为空').max(200),
  content: z.string().min(1, '内容不能为空').max(2000),
  category: z.string().max(50).optional(),
  visibility: z.string().max(20).optional(),
  tags: z.string().max(200).optional(),
})

const studyCalendarQuerySchema = z.object({
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, '月份格式错误(YYYY-MM)')
    .optional(),
})

/**
 * 计算用户截至 refDate(默认今天)的连续签到天数。
 * schema 的 lessonSignUps 不存 continuousDays 字段,基于 createdAt::date 倒序扫描统计。
 * 最多扫 60 天(连续签到上限保护),数据库索引 lesson_sign_ups_user_idx 保证高效。
 */
async function calcContinuousDays(userId: string, refDate: Date = new Date()): Promise<number> {
  const rows = await db
    .selectDistinct({ d: sql<string>`${lessonSignUps.createdAt}::date::text` })
    .from(lessonSignUps)
    .where(eq(lessonSignUps.userId, userId))
    .orderBy(desc(sql<string>`${lessonSignUps.createdAt}::date::text`))
    .limit(60)

  if (!rows.length) return 0

  const cursor = new Date(refDate)
  cursor.setHours(0, 0, 0, 0)
  let days = 0
  for (const row of rows) {
    const rowDate = new Date(`${row.d}T00:00:00`)
    if (Number.isNaN(rowDate.getTime())) continue
    if (rowDate.getTime() === cursor.getTime()) {
      days++
      cursor.setDate(cursor.getDate() - 1)
    } else if (rowDate.getTime() < cursor.getTime()) {
      break
    }
  }
  return days
}

export const miniappCompatRoutes: FastifyPluginAsync = async (server) => {
  // ==========================================================================
  // /learn/* (12 个,课程管理 — 接入 lessons/lessonChapters/lessonChapterSections/comments 真实表)
  // group=lesson,courses=chapters,video=lessonChapterSections
  // ==========================================================================

  // GET /learn/group/:id — 课程分组详情(group=lesson, courses=chapters)
  server.get('/learn/group/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const [lessonRows, chapters] = await Promise.all([
      db.select().from(lessons).where(eq(lessons.id, parsed.data.id)).limit(1),
      db
        .select()
        .from(lessonChapters)
        .where(eq(lessonChapters.lessonId, parsed.data.id))
        .orderBy(asc(lessonChapters.sortOrder), asc(lessonChapters.createdAt)),
    ])
    if (!lessonRows[0]) {
      return reply.status(404).send(error(404, '课程分组不存在'))
    }
    return reply.send(
      success({
        group: {
          id: lessonRows[0].id,
          name: lessonRows[0].title,
          intro: lessonRows[0].intro,
          cover: lessonRows[0].coverImage,
          courses: chapters,
        },
      }),
    )
  })

  // POST /learn/group — 创建课程分组(lessons 表)
  // 2026-10-12 P0 安全修复:课程/视频管理写端点补鉴权(此 8 端点曾漏挂);
  // 2026-11-08 F-166:仅登录不够(任意用户可改价/删课/上下架/增删视频),升级为管理员闸 requireAdmin
  server.post('/learn/group', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = createGroupSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db
      .insert(lessons)
      .values({
        title: parsed.data.title,
        intro: parsed.data.intro ?? null,
        coverImage: parsed.data.coverImage ?? null,
        categoryId: parsed.data.categoryId ?? null,
      })
      .returning({ id: lessons.id })
    return reply.status(201).send(success({ id: rows[0]!.id }))
  })

  // PUT /learn/course/:id — 更新课程
  server.put('/learn/course/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = updateCourseSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const existing = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(eq(lessons.id, parsed.data.id))
      .limit(1)
    if (!existing[0]) {
      return reply.status(404).send(error(404, '课程不存在'))
    }
    const updated = await db
      .update(lessons)
      .set({
        ...(body.data.title !== undefined ? { title: body.data.title } : {}),
        ...(body.data.intro !== undefined ? { intro: body.data.intro } : {}),
        ...(body.data.coverImage !== undefined ? { coverImage: body.data.coverImage } : {}),
        ...(body.data.categoryId !== undefined ? { categoryId: body.data.categoryId } : {}),
        ...(body.data.lecturerName !== undefined ? { lecturerName: body.data.lecturerName } : {}),
        ...(body.data.price !== undefined ? { price: body.data.price } : {}),
        ...(body.data.isFree !== undefined ? { isFree: body.data.isFree } : {}),
        ...(body.data.sort !== undefined ? { sort: body.data.sort } : {}),
        updatedAt: new Date(),
      })
      .where(eq(lessons.id, parsed.data.id))
      .returning({ id: lessons.id })
    return reply.send(success({ id: updated[0]!.id }))
  })

  // DELETE /learn/course/:id — 软删除课程(status=0, isPublished=false)
  server.delete('/learn/course/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    await db
      .update(lessons)
      .set({ status: 0, isPublished: false, updatedAt: new Date() })
      .where(eq(lessons.id, parsed.data.id))
    return reply.send(success({ id: parsed.data.id }))
  })

  // POST /learn/course/:id/issue — 发布课程(isPublished=true)
  server.post('/learn/course/:id/issue', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    await db
      .update(lessons)
      .set({ isPublished: true, updatedAt: new Date() })
      .where(eq(lessons.id, parsed.data.id))
    return reply.send(success({ id: parsed.data.id, status: 'published' }))
  })

  // POST /learn/course/:id/delist — 下架课程(isPublished=false)
  server.post('/learn/course/:id/delist', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    await db
      .update(lessons)
      .set({ isPublished: false, updatedAt: new Date() })
      .where(eq(lessons.id, parsed.data.id))
    return reply.send(success({ id: parsed.data.id, status: 'draft' }))
  })

  // POST /learn/video — 创建视频小节(lessonChapterSections 表)
  server.post('/learn/video', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = createVideoSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db
      .insert(lessonChapterSections)
      .values({
        chapterId: parsed.data.chapterId,
        title: parsed.data.title,
        content: parsed.data.content ?? null,
        videoUrl: parsed.data.videoUrl ?? null,
        duration: parsed.data.duration ?? 0,
        sortOrder: parsed.data.sortOrder ?? 0,
        isFree: parsed.data.isFree ?? false,
      })
      .returning({ id: lessonChapterSections.id })
    return reply.status(201).send(success({ id: rows[0]!.id }))
  })

  // PUT /learn/video/:id — 更新视频小节
  server.put('/learn/video/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = updateVideoSchema.safeParse(request.body)
    if (!body.success) {
      return reply.status(400).send(error(400, body.error.issues[0]?.message ?? '参数错误'))
    }
    const updated = await db
      .update(lessonChapterSections)
      .set({
        ...(body.data.title !== undefined ? { title: body.data.title } : {}),
        ...(body.data.content !== undefined ? { content: body.data.content } : {}),
        ...(body.data.videoUrl !== undefined ? { videoUrl: body.data.videoUrl } : {}),
        ...(body.data.duration !== undefined ? { duration: body.data.duration } : {}),
        ...(body.data.sortOrder !== undefined ? { sortOrder: body.data.sortOrder } : {}),
        ...(body.data.isFree !== undefined ? { isFree: body.data.isFree } : {}),
      })
      .where(eq(lessonChapterSections.id, parsed.data.id))
      .returning({ id: lessonChapterSections.id })
    if (!updated[0]) {
      return reply.status(404).send(error(404, '视频不存在'))
    }
    return reply.send(success({ id: updated[0].id }))
  })

  // DELETE /learn/video/:id — 删除视频小节
  server.delete('/learn/video/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    await db.delete(lessonChapterSections).where(eq(lessonChapterSections.id, parsed.data.id))
    return reply.send(success({ id: parsed.data.id }))
  })

  // GET /learn/video/comments — 视频评论列表(comments 表 resourceType='lesson_video')
  // 联 users 取昵称/头像(小程序 Comment 组件按 nickname 渲染,2026-09-30 补齐)
  server.get('/learn/video/comments', async (request, reply) => {
    const parsed = videoCommentsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { videoId, page, pageSize } = parsed.data
    const where = and(eq(comments.resourceType, 'lesson_video'), eq(comments.resourceId, videoId))
    const [list, totalRows] = await Promise.all([
      db
        .select({
          id: comments.id,
          userId: comments.userId,
          content: comments.content,
          parentId: comments.parentId,
          createdAt: comments.createdAt,
          nickname: users.nickname,
          avatar: users.avatar,
        })
        .from(comments)
        .leftJoin(users, eq(comments.userId, users.id))
        .where(where)
        .orderBy(desc(comments.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(comments)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0 }))
  })

  // POST /learn/video/comment — 创建视频评论(需登录,comments 表 resourceType='lesson_video')
  server.post('/learn/video/comment', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = createVideoCommentSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const rows = await db
      .insert(comments)
      .values({
        userId,
        resourceType: 'lesson_video',
        resourceId: parsed.data.videoId,
        parentId: parsed.data.parentId ?? null,
        content: parsed.data.content,
      })
      .returning({ id: comments.id })
    return reply.status(201).send(success({ id: rows[0]!.id }))
  })

  // POST /learn/video/log — 视频学习日志(需登录,upsert lessonRecords + 追加 lessonRecordLogs)
  server.post('/learn/video/log', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = videoLogSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    // 若提供 lessonId,upsert lessonRecords 并追加 log
    if (parsed.data.lessonId) {
      const { lessonId, videoId } = parsed.data
      const sectionId = videoId ?? null
      // F-213:改单条 upsert,首次观看即落库(不再依赖"先查有行才 update")
      const upsertSet = {
        ...(parsed.data.position !== undefined ? { lastPosition: parsed.data.position } : {}),
        updatedAt: new Date(),
      }
      const upsertValues = {
        userId,
        lessonId,
        sectionId,
        lastPosition: parsed.data.position ?? 0,
        watchDuration: parsed.data.duration ?? 0,
        status: parsed.data.position ? 1 : 0,
      }
      let recordId: string
      if (sectionId) {
        // 冲突键 = 唯一索引 lesson_records_user_lesson_section_unique(user_id, lesson_id, section_id)
        const rows = await db
          .insert(lessonRecords)
          .values(upsertValues)
          .onConflictDoUpdate({
            target: [lessonRecords.userId, lessonRecords.lessonId, lessonRecords.sectionId],
            set: upsertSet,
          })
          .returning({ id: lessonRecords.id })
        recordId = rows[0]!.id
      } else {
        // section_id 可空,PG 唯一索引不把 NULL 视为相等 ⇒ ON CONFLICT 命中不到,保持"先查后写"
        const existing = await db
          .select({ id: lessonRecords.id })
          .from(lessonRecords)
          .where(
            and(
              eq(lessonRecords.userId, userId),
              eq(lessonRecords.lessonId, lessonId),
              sql`${lessonRecords.sectionId} IS NULL`,
            ),
          )
          .limit(1)
        const existingId = existing[0]?.id
        if (existingId) {
          await db.update(lessonRecords).set(upsertSet).where(eq(lessonRecords.id, existingId))
          recordId = existingId
        } else {
          const inserted = await db
            .insert(lessonRecords)
            .values(upsertValues)
            .returning({ id: lessonRecords.id })
          recordId = inserted[0]!.id
        }
      }
      await db.insert(lessonRecordLogs).values({
        recordId,
        userId,
        action: parsed.data.action ?? 'heartbeat',
        position: parsed.data.position ?? 0,
        duration: parsed.data.duration ?? 0,
      })
    }
    return reply.send(success({}))
  })

  // ==========================================================================
  // /study/* (4 个,学习功能 — 接入 lessons/lessonChapterSections/lessonRecords 真实表)
  // 注:studyGroups/studyPlans 表不存在,用 lessons(已发布课程)/lessonSignUps(我的报名)代理
  // ==========================================================================

  // GET /study/groups — 学习分组列表(=已发布课程)
  server.get('/study/groups', async (request, reply) => {
    const parsed = studyGroupsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, search } = parsed.data
    const conds = [eq(lessons.isPublished, true), eq(lessons.status, 1)]
    if (search) conds.push(ilike(lessons.title, `%${search}%`))
    const where = and(...conds)
    const [list, totalRows] = await Promise.all([
      db
        .select({
          id: lessons.id,
          name: lessons.title,
          intro: lessons.intro,
          cover: lessons.coverImage,
          studentCount: lessons.signupCount,
          lessonCount: lessons.lessonCount,
        })
        .from(lessons)
        .where(where)
        .orderBy(desc(lessons.signupCount), desc(lessons.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(lessons)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0 }))
  })

  // GET /study/groups/:id — 学习分组详情(含小节视频列表)
  //
  // P1 收口:本端点此前**无鉴权**且把 lessonChapterSections.videoUrl 桶直链原样下发 ⇒
  // 任何人按课程 id 即可批量抓走全部云存储直链,绕过 /api/learn/lessons/:id/sections/:sectionId/play
  // 的签名校验。现在:
  //  - 需登录(checkAuth,与本文件其它用户端点同一写法);
  //  - 视频址一律换成指向 /play 的短时签名 URL(buildSignedVideoUrl,payload 与 learn 侧同源,
  //    resourceId = 小节 id),响应体不再出现桶直链;
  //  - 付费课的非免费小节按报名记录判(findSignUp,learn 侧既有判据),未报名 ⇒ url 为 null,
  //    不伪造、不回退直链;
  //  - 免费课/免费小节:登录即可播,同样只发签名地址(/play 对免费小节只验签名、不查报名);
  //  - 草稿/未发布课 ⇒ 404(与 /learn/lessons/:id 详情及 /play 同一可见性判据)。
  server.get('/study/groups/:id', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const lessonRows = await db
      .select()
      .from(lessons)
      .where(eq(lessons.id, parsed.data.id))
      .limit(1)
    if (!lessonRows[0] || !lessonRows[0].isPublished) {
      return reply.status(404).send(error(404, '分组不存在'))
    }
    const lesson = lessonRows[0]
    // 付费课才查报名;免费课不存在"购买判定"
    const signedUp = lesson.isFree ? true : Boolean(await findSignUp(lesson.id, userId))
    // 查所有章节的小节作为 videos 列表
    const chapters = await db
      .select()
      .from(lessonChapters)
      .where(eq(lessonChapters.lessonId, parsed.data.id))
      .orderBy(asc(lessonChapters.sortOrder))
    const host = request.headers.host ?? 'localhost'
    const origin = `${request.protocol ?? 'http'}://${host}`
    const videos: Array<{
      id: string
      title: string
      url: string | null
      duration: number
      chapterId: string
    }> = []
    for (const ch of chapters) {
      const secs = await db
        .select({
          id: lessonChapterSections.id,
          title: lessonChapterSections.title,
          url: lessonChapterSections.videoUrl,
          duration: lessonChapterSections.duration,
          chapterId: lessonChapterSections.chapterId,
          isFree: lessonChapterSections.isFree,
        })
        .from(lessonChapterSections)
        .where(eq(lessonChapterSections.chapterId, ch.id))
        .orderBy(asc(lessonChapterSections.sortOrder))
      videos.push(
        ...secs.map((s) => {
          // 无视频源 ⇒ 保持 null;有源但无权 ⇒ 也置 null(绝不回退桶直链)
          let url: string | null = null
          if (s.url && (lesson.isFree || s.isFree || signedUp)) {
            url = buildSignedVideoUrl({
              baseUrl: `${origin}/api/learn/lessons/${lesson.id}/sections/${s.id}/play`,
              userId,
              resourceId: s.id,
            }).url
          }
          return {
            id: s.id,
            title: s.title,
            url,
            duration: s.duration,
            chapterId: s.chapterId,
          }
        }),
      )
    }
    return reply.send(
      success({
        id: lesson.id,
        name: lesson.title,
        intro: lesson.intro,
        cover: lesson.coverImage,
        videos,
      }),
    )
  })

  // GET /study/videos — 学习视频列表(公开,分页 + 标题搜索 + 课程分类)
  // 静态路由,注册在 /study/videos/:id 之前;两者互不遮蔽(Fastify 静态段优先),
  // 但**不得**为省事把本路径并入某个 `/study/videos/[^/]+` 正则白名单 —— 见 AGENTS.md §5。
  server.get('/study/videos', async (request, reply) => {
    const parsed = studyVideosQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, search, category } = parsed.data
    const result = await findPublishedVideoFeed({
      page,
      pageSize,
      ...(search ? { search } : {}),
      ...(category && UUID_RE.test(category) ? { categoryId: category } : {}),
    })
    // 本文件是「兼容层」:查询模块给领域字段名(courseTitle),出网时映射回两端已在用的
    // 历史契约名(name = 课程名),避免在端内各拼一份适配。
    return reply.send(
      success({
        list: result.list.map((v) => ({
          id: v.id,
          courseId: v.courseId,
          title: v.title,
          name: v.courseTitle,
          cover: v.cover,
          teacherName: v.teacherName,
          avatar: v.avatar,
          duration: v.duration,
          createdAt: v.createdAt,
        })),
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
      }),
    )
  })

  // GET /study/videos/:id — 视频小节详情
  // 出网契约 = 小程序播放页 `VideoData`(apps/miniapp-taro/src/pages/study/video-detail/index.tsx)。
  // 此前只回小节 6 列 ⇒ coverUrl/chapters/teacher/description 全 undefined,页面上播放器有源、
  // 目录是空的、选集切不了。现在按 小节 → 章节 → 课程 → 分类 一次取齐,并按付费门槛决定给不给播址
  // (付费未报名 ⇒ playUrl/url 为 null,但元信息照给,页面不塌)。
  server.get('/study/videos/:id', async (request, reply) => {
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db
      .select({
        id: lessonChapterSections.id,
        title: lessonChapterSections.title,
        url: lessonChapterSections.videoUrl,
        duration: lessonChapterSections.duration,
        content: lessonChapterSections.content,
        isFree: lessonChapterSections.isFree,
        chapterId: lessonChapterSections.chapterId,
        lessonId: lessonChapters.lessonId,
        lessonTitle: lessons.title,
        coverImage: lessons.coverImage,
        intro: lessons.intro,
        lecturerName: lessons.lecturerName,
        lessonIsFree: lessons.isFree,
        price: lessons.price,
        categoryName: learnCategories.name,
      })
      .from(lessonChapterSections)
      .innerJoin(lessonChapters, eq(lessonChapterSections.chapterId, lessonChapters.id))
      .innerJoin(lessons, eq(lessonChapters.lessonId, lessons.id))
      .leftJoin(learnCategories, eq(lessons.categoryId, learnCategories.id))
      .where(eq(lessonChapterSections.id, parsed.data.id))
      .limit(1)
    const row = rows[0]
    if (!row) {
      return reply.status(404).send(error(404, '视频不存在'))
    }

    // 放行口径只按**库里已有的免费标志**判:小节开了试看,或整课免费。
    // 本路由没有 preHandler ⇒ request.userId 恒 undefined(request.userId 的三个赋值点
    // authenticate / open-capability / internal-service-token 全是 preHandler),所以这里**不写**
    // "已报名则放行"那种永不成立的分支;付费小节的播放一律走鉴权出口
    // GET /api/learn/section/:id/video(带 isSignedUp 判定 + 签名)。
    const playable = row.isFree || row.lessonIsFree

    // 选集目录:同一课程下全部小节(按章节序 + 小节序)。目录只给标题/时长,不带播址 ——
    // 切换选集时前端会再打一次本路由,付费门槛在那一次照样生效。
    const catalog = await db
      .select({
        id: lessonChapterSections.id,
        title: lessonChapterSections.title,
        duration: lessonChapterSections.duration,
        chapterSort: lessonChapters.sortOrder,
        sectionSort: lessonChapterSections.sortOrder,
      })
      .from(lessonChapterSections)
      .innerJoin(lessonChapters, eq(lessonChapterSections.chapterId, lessonChapters.id))
      .where(eq(lessonChapters.lessonId, row.lessonId))
      .orderBy(asc(lessonChapters.sortOrder), asc(lessonChapterSections.sortOrder))

    const playUrl = playable ? row.url : null
    return reply.send(
      success({
        id: row.id,
        title: row.title,
        url: playUrl,
        playUrl,
        duration: row.duration,
        content: row.content,
        isFree: row.isFree,
        chapterId: row.chapterId,
        courseId: row.lessonId,
        courseName: row.lessonTitle,
        coverUrl: row.coverImage,
        description: row.intro,
        teacher: row.lecturerName,
        tags: row.categoryName ? [row.categoryName] : [],
        amount: Number(row.price ?? 0),
        payType: row.lessonIsFree ? 0 : 1,
        chapters: catalog.map((c) => ({
          id: c.id,
          title: c.title,
          duration: formatMediaTime(c.duration),
        })),
      }),
    )
  })

  // GET /study/ranking — 学习排行榜(按 lessonRecords 聚合用户:完成数+观看时长)
  // minutes = 观看秒数折分钟(小程序排行榜页按 minutes 渲染,2026-09-30 补齐)
  server.get('/study/ranking', async (request, reply) => {
    const parsed = rankingQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db.execute(sql`
      SELECT
        lr.user_id,
        u.nickname,
        u.avatar,
        COALESCE(SUM(lr.watch_duration), 0)::int AS watch_duration,
        COALESCE(ROUND(SUM(lr.watch_duration) / 60.0), 0)::int AS minutes,
        COUNT(*) FILTER (WHERE lr.status = 2)::int AS completed_count,
        COALESCE(AVG(lr.progress)::int, 0) AS progress
      FROM lesson_records lr
      JOIN users u ON u.id = lr.user_id
      GROUP BY lr.user_id, u.nickname, u.avatar
      ORDER BY completed_count DESC, watch_duration DESC
      LIMIT ${parsed.data.limit}
    `)
    return reply.send(success({ list: rows as Record<string, unknown>[] }))
  })

  // ==========================================================================
  // /study/* 鉴权版(6 个,2026-07-26 真实化 — 接入 lessonRecords / lessonRecordLogs / lessonSignUps)
  // 注:lessonSignUps 实际表无 signinAt/continuousDays 字段,基于 createdAt 倒序计算连续天数
  //     lessonRecords 无 content/meta,progress 上报基于 watchDuration + lastPosition 计算
  //     lessonRecordLogs 无 chapterId/sectionId/meta,chapter/section 维度通过 recordId 关联 lessonRecords
  // ==========================================================================

  // GET /study/info — 学习概览(已登录)
  // 数据源:lessonRecords 聚合(todayMinutes/totalMinutes/courses/completedLessons)
  //        + lesson_sign_ups 派生连续签到天数
  server.get('/study/info', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!

    const [aggr] = await db
      .select({
        todayMinutes: sql<number>`COALESCE(SUM(CASE WHEN ${lessonRecords.createdAt}::date = current_date THEN ${lessonRecords.watchDuration} ELSE 0 END) / 60, 0)::int`,
        totalMinutes: sql<number>`COALESCE(SUM(${lessonRecords.watchDuration}) / 60, 0)::int`,
        courses: sql<number>`COUNT(DISTINCT ${lessonRecords.lessonId})::int`,
        totalLessons: sql<number>`COUNT(*)::int`,
        completedLessons: sql<number>`COUNT(*) FILTER (WHERE ${lessonRecords.status} = 2)::int`,
      })
      .from(lessonRecords)
      .where(eq(lessonRecords.userId, userId))

    const continuousDays = await calcContinuousDays(userId)

    return reply.send(
      success({
        todayMinutes: aggr?.todayMinutes ?? 0,
        totalMinutes: aggr?.totalMinutes ?? 0,
        continuousDays,
        courses: aggr?.courses ?? 0,
        totalLessons: aggr?.totalLessons ?? 0,
        completedLessons: aggr?.completedLessons ?? 0,
      }),
    )
  })

  // POST /study/signin — 学习签到(已登录)
  // 业务逻辑:今天已签到→409;上次签到为昨天→连续+1;否则→重置为 1
  server.post('/study/signin', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = studySigninSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    // 用 DB 端 current_date 统一时区,避免 JS toISOString 在 +08 时区下偏移一天
    const [todaySignIn] = await db
      .select({ d: sql<string>`${lessonSignUps.createdAt}::date::text` })
      .from(lessonSignUps)
      .where(
        and(eq(lessonSignUps.userId, userId), sql`${lessonSignUps.createdAt}::date = current_date`),
      )
      .limit(1)

    if (todaySignIn) {
      return reply.status(409).send(error(409, '今日已签到'))
    }

    const [yesterdaySignIn] = await db
      .select({ d: sql<string>`${lessonSignUps.createdAt}::date::text` })
      .from(lessonSignUps)
      .where(
        and(
          eq(lessonSignUps.userId, userId),
          sql`${lessonSignUps.createdAt}::date = current_date - interval '1 day'`,
        ),
      )
      .limit(1)

    let continuousDays = 1
    if (yesterdaySignIn) {
      // 以昨天为锚点计算历史连续天数
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const prevStreak = await calcContinuousDays(userId, yesterday)
      continuousDays = prevStreak + 1
    }

    // studyPlanId:该用户最近更新的学习计划;没有计划则落 NULL(正常态,读侧回落课程名)
    const studyPlanId = await findLatestStudyPlanId(userId)
    const [inserted] = await db
      .insert(lessonSignUps)
      .values({
        userId,
        lessonId: parsed.data.lessonId,
        studyPlanId,
        status: 1,
        progress: 0,
      })
      .returning({ id: lessonSignUps.id, createdAt: lessonSignUps.createdAt })

    return reply.status(201).send(
      success({
        id: inserted!.id,
        signinAt: inserted!.createdAt,
        continuousDays,
      }),
    )
  })

  // POST /study/clockin — 打卡(已登录)
  // 数据源:upsert lessonRecords(userId + lessonId + sectionId IS NULL)累加 watchDuration
  //        + 今日 lesson_records 聚合返回 todayDuration
  //        + lessonSignUps 派生 streak
  server.post('/study/clockin', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = studyClockinSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { lessonId, duration } = parsed.data

    // 查找或创建 lesson_record(sectionId=NULL 视为课程级打卡)
    const [existing] = await db
      .select({ id: lessonRecords.id })
      .from(lessonRecords)
      .where(
        and(
          eq(lessonRecords.userId, userId),
          eq(lessonRecords.lessonId, lessonId),
          sql`${lessonRecords.sectionId} IS NULL`,
        ),
      )
      .limit(1)

    let recordId: string
    if (existing) {
      await db
        .update(lessonRecords)
        .set({
          watchDuration: sql`${lessonRecords.watchDuration} + ${duration}`,
          status: sql`GREATEST(${lessonRecords.status}, 1)`,
          updatedAt: new Date(),
        })
        .where(eq(lessonRecords.id, existing.id))
      recordId = existing.id
    } else {
      const [inserted] = await db
        .insert(lessonRecords)
        .values({
          userId,
          lessonId,
          watchDuration: duration,
          status: 1,
        })
        .returning({ id: lessonRecords.id })
      recordId = inserted!.id
    }

    // 今日累计观看时长(秒)+ 连续签到天数
    const [todayAgg] = await db
      .select({
        todayDuration: sql<number>`COALESCE(SUM(${lessonRecords.watchDuration}), 0)::int`,
      })
      .from(lessonRecords)
      .where(
        and(eq(lessonRecords.userId, userId), sql`${lessonRecords.createdAt}::date = current_date`),
      )

    const streak = await calcContinuousDays(userId)

    return reply.send(
      success({
        id: recordId,
        todayDuration: todayAgg?.todayDuration ?? 0,
        streak,
      }),
    )
  })

  // POST /study/progress — 进度上报(已登录)
  // 数据源:find/create lessonRecord(by userId + lessonId + sectionId),progress = position/totalDuration*100
  //        + append lessonRecordLogs(action='progress'|'complete')
  // 业务逻辑:progress >= 100 → status=2 + completedAt=now + action='complete'
  server.post('/study/progress', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = studyProgressSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { lessonId, chapterId, sectionId, position, duration } = parsed.data

    // 解析 section 总时长(用于计算 progress)
    let totalDuration = 0
    if (sectionId) {
      const [section] = await db
        .select({ duration: lessonChapterSections.duration })
        .from(lessonChapterSections)
        .where(eq(lessonChapterSections.id, sectionId))
        .limit(1)
      totalDuration = section?.duration ?? 0
    }

    // 定位已有记录
    const conds = [
      eq(lessonRecords.userId, userId),
      eq(lessonRecords.lessonId, lessonId),
      sectionId ? eq(lessonRecords.sectionId, sectionId) : sql`${lessonRecords.sectionId} IS NULL`,
    ]
    if (chapterId) conds.push(eq(lessonRecords.chapterId, chapterId))

    const [existing] = await db
      .select({ id: lessonRecords.id, totalDuration: lessonRecords.totalDuration })
      .from(lessonRecords)
      .where(and(...conds))
      .limit(1)

    const effectiveTotal = existing?.totalDuration ?? totalDuration
    const progress =
      effectiveTotal > 0 ? Math.min(100, Math.round((position / effectiveTotal) * 100)) : 0
    const completed = progress >= 100

    let recordId: string
    if (existing) {
      await db
        .update(lessonRecords)
        .set({
          progress,
          status: completed ? 2 : sql`GREATEST(${lessonRecords.status}, 1)`,
          lastPosition: position,
          watchDuration: sql`${lessonRecords.watchDuration} + ${duration}`,
          ...(totalDuration > 0 && existing.totalDuration === 0 ? { totalDuration } : {}),
          ...(completed ? { completedAt: new Date() } : {}),
          updatedAt: new Date(),
        })
        .where(eq(lessonRecords.id, existing.id))
      recordId = existing.id
    } else {
      const [inserted] = await db
        .insert(lessonRecords)
        .values({
          userId,
          lessonId,
          chapterId: chapterId ?? null,
          sectionId: sectionId ?? null,
          watchDuration: duration,
          totalDuration,
          lastPosition: position,
          progress,
          status: completed ? 2 : 1,
          ...(completed ? { completedAt: new Date() } : {}),
        })
        .returning({ id: lessonRecords.id })
      recordId = inserted!.id
    }

    const [log] = await db
      .insert(lessonRecordLogs)
      .values({
        recordId,
        userId,
        action: completed ? 'complete' : 'progress',
        position,
        duration,
      })
      .returning({ id: lessonRecordLogs.id })

    return reply.send(
      success({
        id: log!.id,
        progress,
        completed,
      }),
    )
  })

  // POST /study/share — 分享(已登录)
  // 数据源:find/create lessonRecord + insert lessonRecordLog(action='share')
  //        + 统计 userId 当日 action='share' 条数作为 shareCount
  // 注:lessonRecordLogs 实际表无 meta/platform 字段,platform 仅在响应中透传
  server.post('/study/share', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = studyShareSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { lessonId, platform } = parsed.data

    const [existing] = await db
      .select({ id: lessonRecords.id })
      .from(lessonRecords)
      .where(
        and(
          eq(lessonRecords.userId, userId),
          eq(lessonRecords.lessonId, lessonId),
          sql`${lessonRecords.sectionId} IS NULL`,
        ),
      )
      .limit(1)

    let recordId: string
    if (existing) {
      recordId = existing.id
    } else {
      const [inserted] = await db
        .insert(lessonRecords)
        .values({
          userId,
          lessonId,
          status: 1,
        })
        .returning({ id: lessonRecords.id })
      recordId = inserted!.id
    }

    const [log] = await db
      .insert(lessonRecordLogs)
      .values({
        recordId,
        userId,
        action: 'share',
        position: 0,
        duration: 0,
      })
      .returning({ id: lessonRecordLogs.id })

    const [shareAgg] = await db
      .select({ count: sql<number>`COUNT(*)::int` })
      .from(lessonRecordLogs)
      .where(
        and(
          eq(lessonRecordLogs.userId, userId),
          eq(lessonRecordLogs.action, 'share'),
          sql`${lessonRecordLogs.createdAt}::date = current_date`,
        ),
      )

    return reply.send(
      success({
        shareId: log!.id,
        shareCount: shareAgg?.count ?? 0,
        platform,
      }),
    )
  })

  // GET /study/calendar — 学习日历(已登录,最近 30 天或指定月份)
  // 数据源:lessonRecords 按 createdAt::date 聚合,无数据的日期填 0
  server.get('/study/calendar', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const parsed = studyCalendarQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }

    let startDate: Date
    let endDate: Date
    if (parsed.data.month) {
      const [yStr, mStr] = parsed.data.month.split('-')
      const y = Number(yStr)
      const m = Number(mStr)
      startDate = new Date(Date.UTC(y, m - 1, 1))
      endDate = new Date(Date.UTC(y, m, 1))
    } else {
      // 用 UTC 零点与 DB current_date(UTC)对齐,避免 setHours(本地零点)+toISOString 偏移一天
      const today = new Date()
      today.setUTCHours(0, 0, 0, 0)
      endDate = new Date(today)
      endDate.setUTCDate(endDate.getUTCDate() + 1)
      startDate = new Date(today)
      startDate.setUTCDate(startDate.getUTCDate() - 29)
    }

    const rows = await db
      .select({
        date: sql<string>`${lessonRecords.createdAt}::date::text`,
        duration: sql<number>`COALESCE(SUM(${lessonRecords.watchDuration}), 0)::int`,
        lessonCount: sql<number>`COUNT(DISTINCT ${lessonRecords.lessonId})::int`,
      })
      .from(lessonRecords)
      .where(
        and(
          eq(lessonRecords.userId, userId),
          gte(lessonRecords.createdAt, startDate),
          lt(lessonRecords.createdAt, endDate),
        ),
      )
      .groupBy(sql`${lessonRecords.createdAt}::date`)
      .orderBy(sql`${lessonRecords.createdAt}::date`)

    const dataMap = new Map(rows.map((r) => [r.date, r]))
    const days: Array<{ date: string; duration: number; lessonCount: number }> = []
    const cursor = new Date(startDate)
    while (cursor < endDate) {
      const dateStr = cursor.toISOString().slice(0, 10)
      const data = dataMap.get(dateStr)
      days.push({
        date: dateStr,
        duration: data?.duration ?? 0,
        lessonCount: data?.lessonCount ?? 0,
      })
      cursor.setDate(cursor.getDate() + 1)
    }

    return reply.send(success({ days }))
  })

  // ==========================================================================
  // /workflows/* (2 个,n8n 工作流 — 2026-08-31 真实化,复用 n8n-proxy.ts 的接入模式)
  // 列表:配置 N8N_DOMAIN/N8N_API_KEY 环境变量时真实 fetch n8n REST API,
  //       否则返回带 notAvailable 标记的桩;创建:内部转发到 /agentZhsApi/n8n/addAgent
  // ==========================================================================
  server.get('/workflows/n8n', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const domain = process.env.N8N_DOMAIN
    const key = process.env.N8N_API_KEY
    // 无真实实现可用:未配置 n8n 环境变量,保留桩并带 notAvailable 标记(对齐 n8n-proxy.ts stub 语义)
    if (!domain || !key) {
      return reply.send(
        success({
          notAvailable: true,
          reason: '未配置 N8N_DOMAIN/N8N_API_KEY 环境变量,n8n 工作流列表不可用',
          list: [],
          total: 0,
          source: 'unconfigured',
        }),
      )
    }
    try {
      const url = `https://${domain.replace(/^https?:\/\//, '')}/api/v1/workflows?active=true`
      // SSRF 防护:fetch 前校验 URL,拒绝内网/保留地址(对齐 n8n-proxy.ts)
      try {
        await ensureSafeFetchUrl(url)
      } catch (ssrfErr) {
        return reply
          .status(400)
          .send(error(400, `n8n domain blocked: ${(ssrfErr as Error).message}`))
      }
      // 重定向落点逐跳复检:domain 用户可控,裸 fetch 默认 follow 会绕过首跳检查。
      const resp = await safeFetch(url, {
        method: 'GET',
        headers: { 'X-N8N-API-KEY': key, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      })
      if (!resp.ok) {
        return reply.send(
          success({
            notAvailable: true,
            reason: `n8n API 返回 ${resp.status} ${resp.statusText}`,
            list: [],
            total: 0,
            source: 'n8n_api_unreachable',
          }),
        )
      }
      const raw = (await resp.json()) as { data?: Array<Record<string, unknown>> }
      const list = (raw.data ?? []).map((w) => ({
        id: w.id,
        name: w.name,
        active: w.active,
        updatedAt: w.updatedAt,
      }))
      return reply.send(
        success({ notAvailable: false, list, total: list.length, source: 'n8n_live_api' }),
      )
    } catch (e) {
      return reply.send(
        success({
          notAvailable: true,
          reason: `调用 n8n API 失败: ${(e as Error).message}`,
          list: [],
          total: 0,
          source: 'n8n_fetch_error',
        }),
      )
    }
  })

  // 创建:兼容字段映射后内部转发到主路由 /agentZhsApi/n8n/addAgent
  // (n8n-proxy.ts 真实 INSERT agents + zhs_agent_examine,提交审核)
  server.post('/workflows/n8n/create', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({
        name: z.string().min(1).max(200).optional(),
        agentName: z.string().min(1).max(200).optional(),
        agent_name: z.string().min(1).max(200).optional(),
        description: z.string().max(2000).optional(),
        agentDescription: z.string().max(2000).optional(),
        agent_description: z.string().max(2000).optional(),
        model: z.string().max(128).optional(),
        agentModel: z.string().max(128).optional(),
        avatar: z.string().max(512).optional(),
        agentAvatar: z.string().max(512).optional(),
      })
      .parse(request.body ?? {})
    const agentName = parsed.agentName ?? parsed.agent_name ?? parsed.name
    const agentDescription =
      parsed.agentDescription ?? parsed.agent_description ?? parsed.description
    if (!agentName || !agentDescription) {
      return reply.status(400).send(error(400, 'name 与 description 必填'))
    }
    return proxyToMainRoute(server, 'POST', '/agentZhsApi/n8n/addAgent', request, reply, {
      agent_name: agentName,
      agent_description: agentDescription,
      connector_user_id: request.userId!,
      agent_variables: {},
      agent_model: parsed.agentModel ?? parsed.model ?? 'n8n',
      agent_avatar: parsed.agentAvatar ?? parsed.avatar ?? undefined,
    })
  })

  // ==========================================================================
  // /agents/* (6 个,智能体互动,真实化 2026-07-26)
  // 表:agentCategories / agentThumbs(zhs_agent_thumbs) / agentCollects(zhs_agent_collect)
  //     agentUseDetails(zhs_agent_useDetail) / agents(主表 usage_count)
  // uuid=request.userId(JWT),botId=:id(路径参数)
  // ==========================================================================
  server.get('/agents/categories', async (_request, reply) => {
    const list = await dbRead
      .select({
        categoryId: agentCategories.categoryId,
        name: agentCategories.name,
        description: agentCategories.description,
        icon: agentCategories.icon,
        sort: agentCategories.sort,
        isPaid: agentCategories.isPaid,
      })
      .from(agentCategories)
      .where(eq(agentCategories.status, '1'))
      .orderBy(agentCategories.sort)
    return reply.send(success({ list, total: list.length }))
  })

  // 收藏切换:已存在则取消,不存在则新增(对齐 agents.ts /collect 的 toggle 语义)
  server.post('/agents/:id/collect', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { id } = request.params as { id: string }
    const userId = request.userId!
    const [existing] = await dbRead
      .select({ id: agentCollects.id })
      .from(agentCollects)
      .where(and(eq(agentCollects.uuid, userId), eq(agentCollects.botId, id)))
      .limit(1)
    if (existing) {
      await db
        .delete(agentCollects)
        .where(and(eq(agentCollects.uuid, userId), eq(agentCollects.botId, id)))
      return reply.send(success({ id, collected: false, action: 'remove' }))
    }
    await db.insert(agentCollects).values({ uuid: userId, botId: id })
    return reply.send(success({ id, collected: true, action: 'add' }))
  })

  // 点赞切换:已存在则取消,不存在则新增(对齐 agents.ts /thumbs 的 toggle 语义)
  server.post('/agents/:id/like', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { id } = request.params as { id: string }
    const userId = request.userId!
    const [existing] = await dbRead
      .select({ id: agentThumbs.id })
      .from(agentThumbs)
      .where(and(eq(agentThumbs.uuid, userId), eq(agentThumbs.botId, id)))
      .limit(1)
    if (existing) {
      await db
        .delete(agentThumbs)
        .where(and(eq(agentThumbs.uuid, userId), eq(agentThumbs.botId, id)))
      return reply.send(success({ id, liked: false, action: 'remove' }))
    }
    await db.insert(agentThumbs).values({ uuid: userId, botId: id })
    return reply.send(success({ id, liked: true, action: 'add' }))
  })

  // 使用记录:插入 agentUseDetails + agents.usage_count +1(若 agent 存在)
  server.post('/agents/:id/use', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { id } = request.params as { id: string }
    const userId = request.userId!
    await db.insert(agentUseDetails).values({ uuid: userId, botId: id })
    await db
      .update(agents)
      .set({ usageCount: sql`${agents.usageCount} + 1`, updatedAt: new Date() })
      .where(eq(agents.botId, id))
    return reply.send(success({ id, used: true }))
  })

  server.get('/agents/use-history', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(agentUseDetails)
        .where(eq(agentUseDetails.uuid, userId))
        .orderBy(desc(agentUseDetails.lastTime))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(agentUseDetails)
        .where(eq(agentUseDetails.uuid, userId)),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/agents/collections', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(agentCollects)
        .where(eq(agentCollects.uuid, userId))
        .orderBy(desc(agentCollects.collectTime))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(agentCollects)
        .where(eq(agentCollects.uuid, userId)),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // ==========================================================================
  // /distribution/* (6 个,分销 — 接入 commissionFlows/withdrawalFlows/users 表,需鉴权)
  // ==========================================================================
  server.get('/distribution/subordinates', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          id: users.id,
          nickname: users.nickname,
          avatar: users.avatar,
          level: users.level,
          isVip: users.isVip,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.parentId, userId))
        .orderBy(desc(users.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.parentId, userId)),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/distribution/invitee-orders', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          id: orders.id,
          orderNo: orders.orderNo,
          amount: orders.amount,
          status: orders.status,
          orderType: orders.orderType,
          createdAt: orders.createdAt,
          paidAt: orders.paidAt,
          userNickname: users.nickname,
        })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .where(eq(users.parentId, userId))
        .orderBy(desc(orders.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(orders)
        .innerJoin(users, eq(orders.userId, users.id))
        .where(eq(users.parentId, userId)),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/distribution/wx-code', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    // 无真实实现:微信二维码需接入微信公众平台 API(AccessToken + 小程序码接口),
    // 仓库后端未配置微信开放平台凭证,保留桩并带 notAvailable 标记
    // (前端 distribution/index.tsx 已容错,二维码加载失败时 toast 提示)
    return reply.send(
      success({
        notAvailable: true,
        reason: '微信二维码生成需接入微信公众平台 API(AccessToken + 小程序码接口),后端暂未配置',
        code: '',
        url: '',
      }),
    )
  })

  server.get('/distribution/flow', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(commissionFlows)
        .where(eq(commissionFlows.beneficiaryId, userId))
        .orderBy(desc(commissionFlows.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(commissionFlows)
        .where(eq(commissionFlows.beneficiaryId, userId)),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/distribution/flow/orders', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          id: commissionFlows.id,
          amount: commissionFlows.amount,
          token: commissionFlows.token,
          type: commissionFlows.type,
          status: commissionFlows.status,
          remark: commissionFlows.remark,
          createdAt: commissionFlows.createdAt,
          orderId: commissionFlows.orderId,
        })
        .from(commissionFlows)
        .where(eq(commissionFlows.beneficiaryId, userId))
        .orderBy(desc(commissionFlows.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(commissionFlows)
        .where(eq(commissionFlows.beneficiaryId, userId)),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/distribution/withdrawal/:id/status', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { id } = request.params as { id: string }
    if (!isUuidString(id)) return reply.status(404).send(error(404, '记录不存在'))
    const userId = request.userId!
    const [flow] = await dbRead
      .select({
        id: withdrawalFlows.id,
        status: withdrawalFlows.status,
        amount: withdrawalFlows.amount,
        fee: withdrawalFlows.fee,
        method: withdrawalFlows.method,
        rejectReason: withdrawalFlows.rejectReason,
        processedAt: withdrawalFlows.processedAt,
        createdAt: withdrawalFlows.createdAt,
      })
      .from(withdrawalFlows)
      .where(and(eq(withdrawalFlows.id, id), eq(withdrawalFlows.userId, userId)))
      .limit(1)
    if (!flow) {
      return reply.send(success({ id, status: 'pending' }))
    }
    const statusMap: Record<number, string> = {
      0: 'pending',
      1: 'processing',
      2: 'completed',
      3: 'failed',
    }
    return reply.send(success({ ...flow, status: statusMap[flow.status] ?? 'pending' }))
  })

  // ==========================================================================
  // /knowledge-planet/* (2 个,知识星球 — 用 newsArticles 表代理)
  // ==========================================================================
  server.get('/knowledge-planet/info', async (_request, reply) => {
    const [aggr] = await dbRead
      .select({
        memberCount: sql<number>`count(*)::int`,
      })
      .from(newsArticles)
      .where(and(eq(newsArticles.isPublished, true), eq(newsArticles.status, 1)))
    return reply.send(
      success({
        name: 'AI 知识星球',
        memberCount: aggr?.memberCount ?? 0,
        description: 'AI 前沿资讯与深度分析',
      }),
    )
  })

  server.get('/knowledge-planet/news', async (request, reply) => {
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const where = and(eq(newsArticles.isPublished, true), eq(newsArticles.status, 1))
    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          id: newsArticles.id,
          title: newsArticles.title,
          summary: newsArticles.summary,
          coverImage: newsArticles.coverImage,
          authorName: newsArticles.authorName,
          viewCount: newsArticles.viewCount,
          publishedAt: newsArticles.publishedAt,
          createdAt: newsArticles.createdAt,
        })
        .from(newsArticles)
        .where(where)
        .orderBy(desc(newsArticles.isPinned), desc(newsArticles.publishedAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(newsArticles)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // ==========================================================================
  // /course-planet (1 个 — 从 lessons 表查已发布课程)
  // ==========================================================================
  server.get('/course-planet', async (request, reply) => {
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const where = and(eq(lessons.isPublished, true), eq(lessons.status, 1))
    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          id: lessons.id,
          title: lessons.title,
          intro: lessons.intro,
          coverImage: lessons.coverImage,
          lecturerName: lessons.lecturerName,
          price: lessons.price,
          isFree: lessons.isFree,
          signupCount: lessons.signupCount,
          lessonCount: lessons.lessonCount,
          createdAt: lessons.createdAt,
        })
        .from(lessons)
        .where(where)
        .orderBy(desc(lessons.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(lessons)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // ==========================================================================
  // /agent/* (5 个,注意是 /agent 不是 /agents,真实化 2026-07-26)
  // 表:userMargins(token 余额) / zhsUserAgentContext(用户智能体上下文 KV)
  // 注:/agent/creation/share 无对应 shares 表,生成临时分享 id 占位
  // ==========================================================================
  server.get('/agent/tokens', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const [margin] = await dbRead
      .select({
        balance: userMargins.tokenQuantity,
        frozen: userMargins.frozenQuantity,
        updatedAt: userMargins.updatedAt,
      })
      .from(userMargins)
      .where(eq(userMargins.userId, userId))
      .limit(1)
    return reply.send(
      success({
        balance: margin?.balance ?? 0,
        locked: margin?.frozen ?? 0,
        updatedAt: margin?.updatedAt ?? null,
      }),
    )
  })

  server.post('/agent/context', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const body = z
      .object({
        agentId: z.string().min(1).max(64),
        contextKey: z.string().max(200).optional(),
        contextValue: z.string().optional(),
        content: z.string().optional(),
        contentType: z.string().max(20).optional(),
        sessionId: z.string().max(64).optional(),
        role: z.string().max(20).optional(),
        fieldName: z.string().max(200).optional(),
        tokens: z.number().int().min(0).optional(),
      })
      .parse(request.body ?? {})
    const [created] = await db
      .insert(zhsUserAgentContext)
      .values({
        userUuid: userId,
        userId,
        agentId: body.agentId,
        contextKey: body.contextKey,
        contextValue: body.contextValue,
        content: body.content,
        contentType: body.contentType ?? 'text',
        sessionId: body.sessionId,
        role: body.role,
        fieldName: body.fieldName,
        tokens: body.tokens ?? 0,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '上下文创建失败'))
    return reply.send(success({ id: String(created.id) }))
  })

  server.get('/agent/context', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { agentId, page, pageSize } = z
      .object({
        agentId: z.string().optional(),
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
      })
      .parse(request.query)
    const conds = [eq(zhsUserAgentContext.userUuid, userId)]
    if (agentId) conds.push(eq(zhsUserAgentContext.agentId, agentId))
    const where = and(...conds)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(zhsUserAgentContext)
        .where(where)
        .orderBy(desc(zhsUserAgentContext.createTime))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(zhsUserAgentContext)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/agent/context/query', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { agentId, contextKey } = z
      .object({
        agentId: z.string().optional(),
        contextKey: z.string().optional(),
      })
      .parse(request.query)
    const conds = [eq(zhsUserAgentContext.userUuid, userId)]
    if (agentId) conds.push(eq(zhsUserAgentContext.agentId, agentId))
    if (contextKey) conds.push(eq(zhsUserAgentContext.contextKey, contextKey))
    const [row] = await dbRead
      .select()
      .from(zhsUserAgentContext)
      .where(and(...conds))
      .orderBy(desc(zhsUserAgentContext.createTime))
      .limit(1)
    return reply.send(success(row ?? {}))
  })

  // 无真实实现:仓库无持久化分享表(shares),保留桩并带 notAvailable 标记;
  // 仍生成短期 CSPRNG shareId 占位,后续若引入分享表可替换为 insert+returning
  server.post('/agent/creation/share', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const body = z.object({ agentId: z.string().max(64).optional() }).parse(request.body ?? {})
    // 2026-08-02 安全审计加固:用 CSPRNG 替代 Math.random()。
    // shareId 用于分享 URL,Math.random() 可预测 → 攻击者可枚举他人分享链接。
    const shareId = `${Date.now().toString(36)}-${randomBytes(4).toString('hex')}`
    const url = body.agentId ? `/agents/${body.agentId}?share=${shareId}` : ''
    return reply.send(
      success({
        notAvailable: true,
        reason: '仓库无持久化分享表(shares),shareId 为短期占位,不入库不校验',
        url,
        id: shareId,
      }),
    )
  })

  // ==========================================================================
  // /chat/* (2 个,需鉴权)
  // ==========================================================================
  server.post('/chat/history', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const where = or(eq(messages.senderId, userId), eq(messages.receiverId, userId))
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(messages)
        .where(where)
        .orderBy(desc(messages.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(messages)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // ==========================================================================
  // /model/* (3 个 — 2026-08-31 真实化:POST/DELETE 复用 /ai 主路由与真实表)
  // ==========================================================================

  // GET /model/chat — 历史对话列表查询(前端 getModelChat)
  // 数据源:zhsAiUserModelChatHistory(与 /ai/history 同源),按 createdAt 倒序分页。
  // 注:该表按消息粒度存储(无独立 conversation 维度),前端期望的 title/modelId/modelName
  // 通过 content 截断 / configId / model 字段映射得到。
  server.get('/model/chat', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const where = eq(zhsAiUserModelChatHistory.userId, userId)
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(zhsAiUserModelChatHistory)
        .where(where)
        .orderBy(desc(zhsAiUserModelChatHistory.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(zhsAiUserModelChatHistory)
        .where(where),
    ])
    const formattedList = list.map((item) => ({
      id: String(item.id),
      title: item.content.slice(0, 30) || '未命名对话',
      time: item.createdAt ? new Date(item.createdAt).toISOString() : '',
      messages: [],
      modelId: String(item.configId),
      modelName: item.model || undefined,
    }))
    return reply.send(
      success({ list: formattedList, total: totalRows[0]?.count ?? 0, page, pageSize }),
    )
  })

  // POST /model/chat — 发起对话(2026-08-31 真实化)
  // 复用主路由 /api/ai/chat(ai-user-model-chat.ts):真实调用 LLM +
  // INSERT zhsAiUserModelChatHistory + recordAiCost;请求体原样透传,由主路由校验
  server.post('/model/chat', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    return proxyToMainRoute(server, 'POST', '/api/ai/chat', request, reply, request.body)
  })

  // DELETE /model/chat/:id — 删除对话(2026-08-31 真实化)
  // 与 GET /model/chat 同源(zhsAiUserModelChatHistory),按 id+userId 删除,
  // 只能删除自己的对话记录(越权删除返回 404,不暴露存在性)
  server.delete('/model/chat/:id', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = idParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '无效的对话 ID'))
    }
    const userId = request.userId!
    const deleted = await db
      .delete(zhsAiUserModelChatHistory)
      .where(
        and(
          eq(zhsAiUserModelChatHistory.id, parsed.data.id),
          eq(zhsAiUserModelChatHistory.userId, userId),
        ),
      )
      .returning({ id: zhsAiUserModelChatHistory.id })
    if (!deleted.length) {
      return reply.status(404).send(error(404, '对话不存在'))
    }
    return reply.send(success({ id: parsed.data.id, deleted: deleted.length > 0 }))
  })

  // ==========================================================================
  // /aigc/* (1 个 — 2026-08-31 真实化,写 aiGcContent 表,
  //          对齐 content-extended.ts POST /content/aigc 的入库模式)
  // ==========================================================================
  server.post('/aigc/publish', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    // 前端 pages/aigc/publish.tsx 传 {contextId,title,subtitle,coverUrl,fileUrl,problem},
    // 映射到 aiGcContent:contextId→agentId,其余元信息序列化进 content
    const parsed = z
      .object({
        contextId: z.string().max(64).optional(),
        agentId: z.string().max(64).optional(),
        gcType: z.string().max(32).optional(),
        title: z.string().max(200).optional(),
        subtitle: z.string().max(500).optional(),
        coverUrl: z.string().max(1024).optional(),
        fileUrl: z.string().max(1024).optional(),
        problem: z.string().max(2000).optional(),
      })
      .safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const meta = {
      title: parsed.data.title,
      subtitle: parsed.data.subtitle,
      coverUrl: parsed.data.coverUrl,
      fileUrl: parsed.data.fileUrl,
      problem: parsed.data.problem,
    }
    const [row] = await db
      .insert(aiGcContent)
      .values({
        userUuid: request.userId!,
        agentId: parsed.data.agentId ?? parsed.data.contextId ?? null,
        gcType: parsed.data.gcType ?? 'text',
        content: JSON.stringify(meta),
        status: 1, // 1=已发布
      })
      .returning({ id: aiGcContent.id })
    return reply.send(success({ id: row?.id, status: 'published' }))
  })

  // ==========================================================================
  // /models/plaza (1 个 — 从 agents 表查已发布智能体)
  // ==========================================================================
  server.get('/models/plaza', async (request, reply) => {
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const offset = (page - 1) * pageSize
    const where = eq(agents.status, 'published')
    const [list, totalRows] = await Promise.all([
      dbRead
        .select({
          agentId: agents.agentId,
          name: agents.name,
          description: agents.description,
          avatar: agents.avatar,
          cover: agents.cover,
          categoryId: agents.categoryId,
          userName: agents.userName,
          isFree: agents.isFree,
          isVipExclusive: agents.isVipExclusive,
          usageCount: agents.usageCount,
          likeCount: agents.likeCount,
          createdAt: agents.createdAt,
        })
        .from(agents)
        .where(where)
        .orderBy(desc(agents.usageCount), desc(agents.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(agents)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // ==========================================================================
  // /ranking (1 个 — 从 users 表按积分/等级排行前 100 名)
  // ==========================================================================
  // 2026-10-27 安全加固(P1):原实现把 `inviteCode` 一并公开 —— 该码是拉新归因凭据,
  // 拿到别人的码即可把新用户归因到自己名下骗奖励(排行榜又恰好把前 100 名全列出来)。
  // 排行榜只需要展示身份与等级,邀请码一律不出现在公开响应里。
  server.get('/ranking', async (_request, reply) => {
    const list = await dbRead
      .select({
        id: users.id,
        nickname: users.nickname,
        avatar: users.avatar,
        level: users.level,
        isVip: users.isVip,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.status, 1))
      .orderBy(desc(users.level), desc(users.createdAt))
      .limit(100)
    return reply.send(success({ list, total: list.length }))
  })

  // ==========================================================================
  // /token/* (2 个,后端有 /token/balance/:userUuid 但无无参数版本,需鉴权)
  // ==========================================================================
  server.get('/token/balance', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const rows = await dbRead.execute(
      sql`SELECT user_uuid, balance, frozen_balance, updated_at FROM user_token_balance WHERE user_uuid = ${userId} LIMIT 1`,
    )
    const row = rows[0] as
      | {
          user_uuid: string
          balance: string | number
          frozen_balance: string | number
          updated_at: Date
        }
      | undefined
    if (!row) {
      return reply.send(success({ balance: 0, frozenBalance: 0 }))
    }
    return reply.send(
      success({
        balance: Number(row.balance),
        frozenBalance: Number(row.frozen_balance),
        updatedAt: row.updated_at,
      }),
    )
  })

  server.get('/token/records', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const where = eq(tokenFlows.userId, userId)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(tokenFlows)
        .where(where)
        .orderBy(desc(tokenFlows.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(tokenFlows)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  // ==========================================================================
  // /messages/* (2 个,需鉴权)
  // ==========================================================================
  server.get('/messages/rooms/:roomId/history', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    // F-211:messages 表无 roomId 列,roomId 按「对端用户 id」解释并要求 UUID;
    // 非法 id 直接 400,禁止退化成「返回本人全量会话」。
    const roomParam = z
      .object({ roomId: z.string().uuid('roomId 须为对端用户 UUID') })
      .safeParse(request.params)
    if (!roomParam.success) {
      return reply.status(400).send(error(400, roomParam.error.issues[0]?.message ?? 'roomId 非法'))
    }
    const { roomId } = roomParam.data
    const { page, pageSize } = pageQuerySchema.parse(request.query)
    const { list, total } = await findMessagesBetween(userId, roomId, page, pageSize)
    return reply.send(success({ list, total, page, pageSize, roomId }))
  })

  server.post('/messages/rooms/:roomId/read', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const roomParam = z
      .object({ roomId: z.string().uuid('roomId 须为对端用户 UUID') })
      .safeParse(request.params)
    if (!roomParam.success) {
      return reply.status(400).send(error(400, roomParam.error.issues[0]?.message ?? 'roomId 非法'))
    }
    const { roomId } = roomParam.data
    // F-211:只清与 roomId 对端的未读,不再全量清空本人所有会话
    const updated = await markMessagesReadWithPeer(userId, roomId)
    return reply.send(success({ roomId, updated, read: true }))
  })

  // ==========================================================================
  // /agents/charge/* (6 个,智能体收费配置,真实化 2026-07-26)
  // 表:zhsAgentBuy(智能体购买记录) + tokenFlows(支付流水,opType=1 扣减)
  // 注:无独立 agent_charge / agent_charge_pay_history 表,用 zhsAgentBuy + tokenFlows 替代
  // 注意:静态路径 /list 必须在参数路径 /:agentId 之前注册,否则会被 :agentId 捕获
  // ==========================================================================
  server.get('/agents/charge/list', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const { page, pageSize, status } = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        pageSize: z.coerce.number().int().min(1).max(100).default(20),
        status: z.string().max(32).optional(),
      })
      .parse(request.query)
    const conds = [eq(zhsAgentBuy.userId, userId)]
    if (status) conds.push(eq(zhsAgentBuy.status, status))
    const where = and(...conds)
    const offset = (page - 1) * pageSize
    const [list, totalRows] = await Promise.all([
      dbRead
        .select()
        .from(zhsAgentBuy)
        .where(where)
        .orderBy(desc(zhsAgentBuy.createdAt))
        .limit(pageSize)
        .offset(offset),
      dbRead
        .select({ count: sql<number>`count(*)::int` })
        .from(zhsAgentBuy)
        .where(where),
    ])
    return reply.send(success({ list, total: totalRows[0]?.count ?? 0, page, pageSize }))
  })

  server.get('/agents/charge/:agentId', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { agentId } = request.params as { agentId: string }
    if (!isUuidString(agentId)) return reply.status(404).send(error(404, '记录不存在'))
    const userId = request.userId!
    const [record] = await dbRead
      .select()
      .from(zhsAgentBuy)
      .where(and(eq(zhsAgentBuy.userId, userId), eq(zhsAgentBuy.agentId, agentId)))
      .orderBy(desc(zhsAgentBuy.createdAt))
      .limit(1)
    if (!record) {
      return reply.send(success({ agentId, chargeType: 'free', amount: 0 }))
    }
    return reply.send(
      success({
        agentId,
        buyId: record.id,
        chargeType: record.status === 'active' ? 'paid' : record.status,
        amount: record.price,
        duration: record.duration,
        expiresAt: record.expiresAt,
        status: record.status,
      }),
    )
  })

  server.post('/agents/charge', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const body = z
      .object({
        // zhs_agent_buy.agent_id 是 uuid NOT NULL 列：非 uuid 串会触发 DB 类型转换错误(500)。
        // 原为 z.string().min(1).max(64)，只约束长度不约束格式。
        agentId: z.uuid(),
        agentName: z.string().max(128).optional(),
        // F-167:价格必须由服务端 agents 表决定,故从入参中移除 price;
        // duration 需有上限,避免客户端换算出极远的 expiresAt。
        duration: z.number().int().min(1).max(MAX_AGENT_DURATION_DAYS).default(30),
        paymentMethod: z.string().max(32).optional(),
        paymentId: z.string().max(128).optional(),
        categoryId: z.number().int().optional(),
        discount: z.number().min(0).max(1).optional(),
        prologue: z.string().optional(),
      })
      .parse(request.body ?? {})
    // F-167:原实现直接采信 body.price —— 客户端传 0 就能以 0 元买下付费智能体。
    // agents.price 以"分"存储,zhs_agent_buy.price 以"元"的十进制字符串存储。
    const [agent] = await dbRead
      .select({ price: agents.price, isFree: agents.isFree })
      .from(agents)
      .where(eq(agents.agentId, body.agentId))
      .limit(1)
    if (!agent) return reply.status(404).send(error(404, '智能体不存在'))
    const priceCents = agent.isFree ? 0 : agent.price
    const expiresAt = new Date(Date.now() + body.duration * 86400000)
    const [created] = await db
      .insert(zhsAgentBuy)
      .values({
        agentId: body.agentId,
        userId,
        price: (priceCents / 100).toFixed(2),
        duration: body.duration,
        expiresAt,
        status: 'pending',
        paymentMethod: body.paymentMethod,
        paymentId: body.paymentId,
        agentName: body.agentName,
        categoryId: body.categoryId,
        discount: body.discount?.toString() ?? '1.00',
        prologue: body.prologue,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '收费记录创建失败'))
    return reply.send(success({ id: created.id }))
  })

  // 支付历史:无 agent_charge_pay_history 表,用 tokenFlows(opType=1 扣减)记录
  // 同时扣减 userMargins.tokenQuantity,保证余额一致性
  server.post('/agents/charge/pay-history', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const body = z
      .object({
        agentId: z.string().max(64).optional(),
        quantity: z.number().int().min(1),
        remark: z.string().max(255).optional(),
        relatedOrderNo: z.string().max(64).optional(),
      })
      .parse(request.body ?? {})
    // 修前这一格有三重资金缺陷(2026-10-25 实测):
    //  ① 余额从 **dbRead 副本**读,再在 JS 里算新值,最后 `.set({ tokenQuantity: 绝对值 })`
    //     整字回写 ⇒ 这一读一写之间任何一笔充值/扣减都被抹掉(经典 lost update,钱会凭空消失);
    //  ② `Math.max(0, currentBalance - quantity)`:余额不够时**静默清零并照样记全额流水、
    //     照样回 200** ⇒ 用户被扣光还不算,流水上写的是他"付了"那么多;
    //  ③ 查不到 margin 行时(`if (margin)`)只插流水、不扣钱 ⇒ 免费购买。
    // 现复用仓内那一份**守卫式原子扣减**(条件 UPDATE 内联 `token_quantity >= quantity`
    // + RETURNING,并同事务写流水),不再在本路由里保留第二套算法(§0.6 单一真相源)。
    let deducted: { balanceAfter: number; flowId: string }
    try {
      deducted = await deductToken(
        userId,
        body.quantity,
        body.remark ?? `agent charge: ${body.agentId ?? 'unknown'}`,
        body.relatedOrderNo,
      )
    } catch (e) {
      const message = (e as Error).message || '扣减失败'
      if (message.includes('Token 余额不足')) return reply.status(402).send(error(402, '余额不足'))
      request.log.error({ err: e, userId, quantity: body.quantity }, '支付历史扣减失败')
      return reply.status(500).send(error(500, message))
    }
    // F-167:本路由是仓内唯一权威的智能体扣币支付事件。修前扣完币就返回,
    // zhs_agent_buy 永远停在 pending —— 用户付了钱拿不到权益,也不会生成任何结算。
    // 因此扣币成功后激活该用户该智能体最新的一笔待支付订单,并由激活后的权威行同步结算。
    let activeBuyId: string | undefined
    if (body.agentId && isUuidString(body.agentId)) {
      const [pending] = await dbRead
        .select()
        .from(zhsAgentBuy)
        .where(
          and(
            eq(zhsAgentBuy.userId, userId),
            eq(zhsAgentBuy.agentId, body.agentId),
            eq(zhsAgentBuy.status, 'pending'),
          ),
        )
        .orderBy(desc(zhsAgentBuy.createdAt))
        .limit(1)
      if (pending) {
        // 条件 UPDATE 只允许 pending → active,并发重复回调不会二次激活/二次结算。
        const [row] = await db
          .update(zhsAgentBuy)
          .set({
            status: 'active',
            paymentMethod: pending.paymentMethod ?? 'token',
            paymentId: body.relatedOrderNo ?? pending.paymentId ?? deducted.flowId,
            updatedAt: new Date(),
          })
          .where(and(eq(zhsAgentBuy.id, pending.id), eq(zhsAgentBuy.status, 'pending')))
          .returning()
        if (row) {
          activeBuyId = row.id
          await syncAgentBuyToSettlement({ ...row, status: 'active' })
        }
      }
    }
    return reply.send(
      success({
        id: deducted.flowId,
        balanceAfter: deducted.balanceAfter,
        ...(activeBuyId ? { activeBuyId } : {}),
      }),
    )
  })

  server.put('/agents/charge', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const body = z
      .object({
        id: z.string().min(1),
        // F-167:status/price/duration 不得由客户端整写 —— 否则可自封 active、
        // 改价或无限延长时长。置 active 只发生在权威支付事件(上方 pay-history)。
        paymentMethod: z.string().max(32).optional(),
        paymentId: z.string().max(128).optional(),
      })
      .parse(request.body ?? {})
    const [existing] = await dbRead
      .select({ id: zhsAgentBuy.id })
      .from(zhsAgentBuy)
      .where(and(eq(zhsAgentBuy.id, body.id), eq(zhsAgentBuy.userId, userId)))
      .limit(1)
    if (!existing) {
      return reply.status(404).send(error(404, '收费记录不存在'))
    }
    const updates: Record<string, unknown> = { updatedAt: new Date() }
    if (body.paymentMethod) updates.paymentMethod = body.paymentMethod
    if (body.paymentId) updates.paymentId = body.paymentId
    const [updated] = await db
      .update(zhsAgentBuy)
      .set(updates)
      .where(and(eq(zhsAgentBuy.id, body.id), eq(zhsAgentBuy.userId, userId)))
      .returning()
    return reply.send(success(updated))
  })

  // 软删:status='cancelled'(对齐 zhsAgentBuy 既有 status 枚举,保留审计历史)
  server.delete('/agents/charge/:id', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const { id } = request.params as { id: string }
    // 形状闸(2026-09-28 普查收口):下面这些 :id 最终会被喂进 uuid 列,非 uuid 字面量让 Postgres
    // 抛 22P02 invalid input syntax for type uuid,而未被兜住就是 500 —— 于是"这条不存在"与
    // "服务坏了"在响应上完全同形。判据只有一份(utils/uuid.ts 的 isUuidString),闸必须在进 SQL 之前。
    if (!isUuidString(id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const userId = request.userId!
    const [existing] = await dbRead
      .select({ id: zhsAgentBuy.id })
      .from(zhsAgentBuy)
      .where(and(eq(zhsAgentBuy.id, id), eq(zhsAgentBuy.userId, userId)))
      .limit(1)
    if (!existing) {
      return reply.status(404).send(error(404, '收费记录不存在'))
    }
    await db
      .update(zhsAgentBuy)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(eq(zhsAgentBuy.id, id))
    return reply.send(success({ id }))
  })

  // ==========================================================================
  // /user/* (6 个,用户中心,需鉴权)
  // 前端用 /user/avatar 等(单数),后端有 /users/:id/avatar(复数+id)
  // 真实化(2026-07-26):接入 users / userAuthInfo / feedbacks 表 CRUD
  // ==========================================================================
  server.get('/user/profile', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const [user] = await db
      .select({
        id: users.id,
        phone: users.phone,
        email: users.email,
        username: users.username,
        nickname: users.nickname,
        avatar: users.avatar,
        bio: users.bio,
        gender: users.gender,
        birthday: users.birthday,
        isVip: users.isVip,
        level: users.level,
        inviteCode: users.inviteCode,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, request.userId!))
      .limit(1)
    if (!user) return reply.status(404).send(error(404, '用户不存在'))
    return reply.send(success(user))
  })

  server.put('/user/avatar', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z.object({ avatar: z.string().min(1).max(2048) }).safeParse(request.body)
    if (!parsed.success)
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? 'avatar 参数错误'))
    await db
      .update(users)
      .set({ avatar: parsed.data.avatar, updatedAt: new Date() })
      .where(eq(users.id, request.userId!))
    return reply.send(success({ avatar: parsed.data.avatar }))
  })

  server.put('/user/nickname', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z.object({ nickname: z.string().min(1).max(64) }).safeParse(request.body)
    if (!parsed.success)
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? 'nickname 参数错误'))
    await db
      .update(users)
      .set({ nickname: parsed.data.nickname, updatedAt: new Date() })
      .where(eq(users.id, request.userId!))
    return reply.send(success({ nickname: parsed.data.nickname }))
  })

  // POST /user/phone/bind — 绑定手机号(2026-10-25 补建)
  // 立因:`pkg-user/user/phone.tsx` 与 `components/VerifyCodeModal.tsx` 都调
  // `post('/user/phone/bind', { phone, code })`,而后端注册面从未有过这一条 ⇒ "绑定手机号"
  // 这一步每次都是 404,用户点了没反应。判据按行为规格 auth-extended 的
  // `/auth/change-phone/confirm`(同一验证码存储 verifyCode 消费一次、同一 409 语义、同一限频);
  // 差别只在绑定不要求"旧号验证码"—— 账号此前没有手机号,没有旧号可验。
  server.post(
    '/user/phone/bind',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = z
        .object({
          phone: z
            .string()
            .length(11, '手机号必须为 11 位')
            .regex(/^1[3-9]\d{9}$/, '手机号格式不正确'),
          code: z.string().length(6, '验证码必须为 6 位'),
        })
        .safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { phone, code } = parsed.data
      if (!(await verifyCode(phone, code)))
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      // DB-35:phone 列存密文,占用检查走 phone_lookup 盲索引;写入加密+维护 lookup。
      const phoneNorm = normalizeUserContact('phone', phone)
      if (phoneNorm === '') return reply.status(400).send(error(400, '手机号格式不正确'))
      const [occupied] = await dbRead
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phoneLookup, hashUserContact('phone', phoneNorm)))
        .limit(1)
      if (occupied && occupied.id !== request.userId)
        return reply.status(409).send(error(409, '该手机号已被其他账号绑定'))
      const phonePair = contactWritePair('phone', phone)
      const updated = await db
        .update(users)
        .set({ phone: phonePair.value, phoneLookup: phonePair.lookup, updatedAt: new Date() })
        .where(eq(users.id, request.userId!))
        .returning({ id: users.id })
      if (updated.length === 0) return reply.status(404).send(error(404, '用户不存在'))
      return reply.send(success({ bound: true, phone }))
    },
  )

  // POST /user/email/bind — 绑定邮箱(2026-10-25 补建)
  // 立因同上:`pkg-user/user/email.tsx` 调 `post('/user/email/bind', { email, code })`,后端无此路由。
  // 验证码必须与发送端同一份存储(/auth/email/code 写的是 identifier=邮箱的那一条),
  // 否则就是"发出去的码永远验不过";users.email 也是 unique,占用检查与手机号同型。
  server.post(
    '/user/email/bind',
    { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      if (!(await checkAuth(request, reply))) return
      const parsed = z
        .object({
          email: z.string().email('邮箱格式不正确'),
          code: z.string().length(6, '验证码必须为 6 位'),
        })
        .safeParse(request.body)
      if (!parsed.success)
        return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
      const { email, code } = parsed.data
      if (!(await verifyCode(email, code)))
        return reply.status(400).send(error(400, '验证码错误或已过期'))
      // DB-35:email 列存密文,占用检查走 email_lookup 盲索引;写入加密+维护 lookup。
      const emailNorm = normalizeUserContact('email', email)
      if (emailNorm === '') return reply.status(400).send(error(400, '邮箱格式不正确'))
      const [occupied] = await dbRead
        .select({ id: users.id })
        .from(users)
        .where(eq(users.emailLookup, hashUserContact('email', emailNorm)))
        .limit(1)
      if (occupied && occupied.id !== request.userId)
        return reply.status(409).send(error(409, '该邮箱已被其他账号绑定'))
      const emailPair = contactWritePair('email', email)
      const updated = await db
        .update(users)
        .set({ email: emailPair.value, emailLookup: emailPair.lookup, updatedAt: new Date() })
        .where(eq(users.id, request.userId!))
        .returning({ id: users.id })
      if (updated.length === 0) return reply.status(404).send(error(404, '用户不存在'))
      return reply.send(success({ bound: true, email }))
    },
  )

  server.post('/user/password', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({
        oldPassword: z.string().min(1).max(128),
        newPassword: z.string().min(6).max(128),
      })
      .safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const [user] = await db
      .select({ passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.id, request.userId!))
      .limit(1)
    if (
      !user?.passwordHash ||
      !(await verifyPassword(parsed.data.oldPassword, user.passwordHash))
    ) {
      return reply.status(400).send(error(400, '旧密码错误'))
    }
    const passwordHash = await hashPassword(parsed.data.newPassword)
    // updated 由库侧 RETURNING 派生(守门 134):旧形态无条件回 true,零命中与真改一行同形。
    // changed 形态(门 198 豁免出口):passwordHash 由 hashPassword 新算(盐随机)必变,恒为真变化。
    const changed: { passwordHash: string } = { passwordHash }
    const updatedRows = await db
      .update(users)
      .set({ ...changed, updatedAt: new Date() })
      .where(eq(users.id, request.userId!))
      .returning({ id: users.id })
    return reply.send(success({ success: true, updated: updatedRows.length > 0 }))
  })

  server.post('/user/realname', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({
        realName: z.string().min(1).max(50),
        idCard: z.string().min(1).max(20),
      })
      .safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const { realName, idCard } = parsed.data
    await db
      .insert(userAuthInfo)
      .values({
        userUuid: request.userId!,
        realName,
        idCard,
        authStatus: 'pending',
        // 小程序兼容接口的提交渠道由服务端固定写入，客户端不能自报核验方式。
        authSource: 'miniapp',
      })
      .onConflictDoUpdate({
        target: userAuthInfo.userUuid,
        set: {
          realName,
          idCard,
          authStatus: 'pending',
          authSource: 'miniapp',
          rejectReason: null,
          updatedAt: new Date(),
        },
      })
    return reply.send(success({ userUuid: request.userId!, realName, authStatus: 'pending' }))
  })

  server.post('/user/feedback', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z
      .object({
        content: z.string().min(1).max(5000),
        contact: z.string().max(255).optional(),
        type: z.enum(['bug', 'feature', 'improvement', 'other']).default('other'),
        title: z.string().max(255).optional(),
      })
      .safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    const rows = await db
      .insert(feedbacks)
      .values({
        userId: request.userId!,
        type: parsed.data.type,
        title: parsed.data.title ?? parsed.data.type,
        content: parsed.data.content,
        contact: parsed.data.contact ?? null,
      })
      .returning({ id: feedbacks.id })
    return reply.send(success({ id: rows[0]?.id ?? null }))
  })

  // ==========================================================================
  // /study/plan(学习计划,2026-09-30 起接真表 study_plans)与 /study/rank 别名
  // ==========================================================================

  // GET /study/plan — 我的学习计划(study_plans 表)
  // progress 不落库:当日已学分钟由 lesson_records 实时聚合,
  // 完成度 = min(100, round(当日分钟 / target × 100)) —— 看视频上报进度即自动涨。
  server.get('/study/plan', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const [todayAgg] = await db
      .select({
        todayMinutes: sql<number>`COALESCE(ROUND(SUM(${lessonRecords.watchDuration}) / 60.0), 0)::int`,
      })
      .from(lessonRecords)
      .where(
        and(eq(lessonRecords.userId, userId), sql`${lessonRecords.createdAt}::date = current_date`),
      )
    const todayMinutes = todayAgg?.todayMinutes ?? 0
    const plans = await db
      .select()
      .from(studyPlans)
      .where(eq(studyPlans.userId, userId))
      .orderBy(desc(studyPlans.createdAt))
    const list = plans.map((p) => ({
      id: p.id,
      title: p.title,
      target: p.target,
      minutes: todayMinutes,
      progress: p.target > 0 ? Math.min(100, Math.round((todayMinutes / p.target) * 100)) : 0,
      createdAt: p.createdAt,
    }))
    return reply.send(success({ list: list as Record<string, unknown>[], todayMinutes }))
  })

  // POST /study/plan — 新建学习计划(study_plans 表;此前 404,小程序建计划必失败)
  server.post('/study/plan', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = studyPlanCreateSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const [inserted] = await db
      .insert(studyPlans)
      .values({ userId, title: parsed.data.title, target: parsed.data.target })
      .returning({ id: studyPlans.id })
    return reply.status(201).send(success({ id: inserted!.id }))
  })

  // GET /study/posts — 我的/公开学习动态(学习主页"最近动态"区)
  server.get('/study/posts', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const rows = await db
      .select()
      .from(studyPosts)
      .where(or(eq(studyPosts.userId, userId), eq(studyPosts.visibility, 'public')))
      .orderBy(desc(studyPosts.createdAt))
      .limit(20)
    return reply.send(success({ list: rows as Record<string, unknown>[] }))
  })

  // POST /study/publish — 发布学习动态(study_posts 表;此前 404 且前端吞错,发布无任何反馈)
  server.post('/study/publish', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = studyPublishSchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const userId = request.userId!
    const { title, content, category, visibility, tags } = parsed.data
    const [inserted] = await db
      .insert(studyPosts)
      .values({
        userId,
        title,
        content,
        category: category ?? null,
        visibility: visibility === '公开' ? 'public' : 'private',
        tags: tags
          ? tags
              .split(/[,，\s]+/)
              .map((t) => t.trim())
              .filter(Boolean)
              .slice(0, 10)
          : [],
      })
      .returning({ id: studyPosts.id })
    return reply.status(201).send(success({ id: inserted!.id }))
  })

  // GET /study/rank — 学习排行榜别名(同 /study/ranking;补 minutes = watch_duration/60)
  server.get('/study/rank', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = rankingQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const rows = await db.execute(sql`
      SELECT
        lr.user_id,
        u.nickname,
        u.avatar,
        COALESCE(SUM(lr.watch_duration), 0)::int AS watch_duration,
        COALESCE(ROUND(SUM(lr.watch_duration) / 60.0), 0)::int AS minutes,
        COUNT(*) FILTER (WHERE lr.status = 2)::int AS completed_count,
        COALESCE(AVG(lr.progress)::int, 0) AS progress
      FROM lesson_records lr
      JOIN users u ON u.id = lr.user_id
      GROUP BY lr.user_id, u.nickname, u.avatar
      ORDER BY completed_count DESC, watch_duration DESC
      LIMIT ${parsed.data.limit}
    `)
    return reply.send(success({ list: rows as Record<string, unknown>[] }))
  })

  // ==========================================================================
  // /settings/* (6 个,设置,需鉴权)
  // /settings/notification 单数路径别名(后端权威腿是 /settings/notifications 复数)。
  //   2026-10-18 收口:路径保持单数别名,但 **group 取复数 'notifications'** 与权威腿共用
  //   同一批行 —— 此前它写 group='notification'(单数),把同一份通知偏好劈成两堆,读写互不可见。
  //   响应形状对齐端上已声明的契约 { list: [{ key, title, enabled }] }(端上取 data.list 恒
  //   undefined 即因服务端曾回 { settings } 的 k/v)。title 用存储键承载,**不在服务端拼中文**
  //   (§19);逐键的人类可读文案属端侧 i18n,不在本收口射程内。
  //   cache/clear + cache/size 保留空桩(客户端本地缓存,后端无真实状态可返)
  // ==========================================================================
  server.get('/settings/notification', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const rows = await db
      .select({
        key: userPreferences.key,
        value: userPreferences.value,
      })
      .from(userPreferences)
      .where(
        and(
          eq(userPreferences.userId, request.userId!),
          eq(userPreferences.group, USER_PREFERENCE_GROUPS.notifications),
        ),
      )
    // 端上契约的形状:list = [{ key, title, enabled }]。value 以字符串存储(布尔存 'true'),
    // 这里只把每一行原样映射,不在服务端拼中文(§19);title 承载存储键,端侧按需用 i18n 呈现。
    const list = rows.map((r) => ({
      key: r.key,
      title: r.key,
      enabled: r.value === 'true',
    }))
    return reply.send(success({ list }))
  })

  const notificationSettingsBodySchema = z.record(z.string().min(1).max(100), z.unknown())

  server.put('/settings/notification', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = notificationSettingsBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const body = parsed.data
    const userId = request.userId!
    const requestedKeys = Object.keys(body)
    // F-212:裸 z.record 不限键数,逐键 upsert + Promise.all 会把数万键放大成数万次
    // DB 往返,直接打爆连接池。上限按偏好表真实容量钉死;超限一律 400 且一次库写都不发。
    const NOTIFICATION_PREF_KEYS_MAX = 100
    if (requestedKeys.length > NOTIFICATION_PREF_KEYS_MAX) {
      return reply
        .status(400)
        .send(
          error(
            400,
            `通知偏好键数超限:最多支持 ${NOTIFICATION_PREF_KEYS_MAX} 个键,收到 ${requestedKeys.length} 个`,
          ),
        )
    }
    if (requestedKeys.length === 0) {
      return reply.send(success({ success: true, requested: 0, affected: 0, missedIds: [] }))
    }
    // 一次批量 upsert,用 excluded.value 让每行各写各的值;affected 由 .returning 的
    // 命中集合派生(守门 134),不得把请求侧键数当 affected。
    const writtenKeys = await db
      .insert(userPreferences)
      .values(
        requestedKeys.map((key) => ({
          userId,
          group: USER_PREFERENCE_GROUPS.notifications,
          key,
          value: body[key] === null || body[key] === undefined ? null : String(body[key]),
        })),
      )
      .onConflictDoUpdate({
        target: [userPreferences.userId, userPreferences.group, userPreferences.key],
        set: { value: sql`excluded.value`, updatedAt: new Date() },
      })
      .returning({ id: userPreferences.id, key: userPreferences.key })
      .then((rows: Array<{ key: string }>) => rows.map((r) => r.key))
      .catch(() => [] as string[])
    const writtenSet = new Set(writtenKeys)
    const missedIds = requestedKeys.filter((k) => !writtenSet.has(k))
    return reply.send(
      success({
        success: missedIds.length === 0,
        requested: requestedKeys.length,
        affected: writtenKeys.length,
        missedIds,
      }),
    )
  })

  // 无真实实现:缓存为客户端本地存储,后端无对应状态,
  // 保留桩并带 notAvailable 标记(避免裸空结构误导前端以为后端执行了清理)
  server.post('/settings/cache/clear', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    return reply.send(
      success({
        notAvailable: true,
        reason: '缓存为客户端本地存储,后端无对应状态可清理,请由小程序端自行清理',
        cleared: false,
      }),
    )
  })

  // 无真实实现:同上,缓存大小由客户端本地统计,后端无对应状态
  server.get('/settings/cache/size', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    return reply.send(
      success({
        notAvailable: true,
        reason: '缓存为客户端本地存储,大小需由小程序端本地统计,后端无对应状态',
        size: null,
      }),
    )
  })

  server.post('/settings/language', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z.object({ language: z.string().min(1).max(32) }).safeParse(request.body)
    if (!parsed.success)
      return reply
        .status(400)
        .send(error(400, parsed.error.issues[0]?.message ?? 'language 参数错误'))
    await db
      .insert(userPreferences)
      .values({
        userId: request.userId!,
        group: USER_PREFERENCE_GROUPS.preferences,
        key: 'language',
        value: parsed.data.language,
      })
      .onConflictDoUpdate({
        target: [userPreferences.userId, userPreferences.group, userPreferences.key],
        set: { value: parsed.data.language, updatedAt: new Date() },
      })
    return reply.send(success({ language: parsed.data.language }))
  })

  server.post('/settings/theme', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const parsed = z.object({ theme: z.string().min(1).max(32) }).safeParse(request.body)
    if (!parsed.success)
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? 'theme 参数错误'))
    await db
      .insert(userPreferences)
      .values({
        userId: request.userId!,
        group: USER_PREFERENCE_GROUPS.preferences,
        key: 'theme',
        value: parsed.data.theme,
      })
      .onConflictDoUpdate({
        target: [userPreferences.userId, userPreferences.group, userPreferences.key],
        set: { value: parsed.data.theme, updatedAt: new Date() },
      })
    return reply.send(success({ theme: parsed.data.theme }))
  })

  // ==========================================================================
  // /ai/kling/image (1 个,可灵图片生成 — 2026-08-31 真实化,需鉴权)
  // 内部转发到主路由 /api/chat/kling/image/generate(chat-models.ts):
  // 真实调用可灵 T2I API(KLING_T2I),请求体原样透传,由主路由校验+限流
  // ==========================================================================
  server.post('/ai/kling/image', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    return proxyToMainRoute(
      server,
      'POST',
      '/api/chat/kling/image/generate',
      request,
      reply,
      request.body,
    )
  })

  // ==========================================================================
  // /courses/buy (1 个,课程购买,前端已有 try/catch 容错,需鉴权)
  // ==========================================================================
  server.post('/courses/buy', async (request, reply) => {
    if (!(await checkAuth(request, reply))) return
    const userId = request.userId!
    const body = z
      .object({
        courseId: z.uuid({ error: '无效的课程 ID' }),
        paymentMethod: z.string().max(32).optional(),
      })
      .parse(request.body ?? {})
    const [course] = await dbRead
      .select({
        id: lessons.id,
        title: lessons.title,
        price: lessons.price,
        isFree: lessons.isFree,
      })
      .from(lessons)
      .where(and(eq(lessons.id, body.courseId), eq(lessons.status, 1)))
      .limit(1)
    if (!course) {
      return reply.status(404).send(error(404, '课程不存在'))
    }
    const coursePrice = Number(course.price)
    if (course.isFree || coursePrice <= 0) {
      return reply.send(
        success({ orderId: '', orderNo: '', amount: 0, status: 'free', courseTitle: course.title }),
      )
    }
    const orderNo = `ord_${Date.now().toString(36)}_${randomBytes(4).toString('hex')}`
    // 余额账户只有一份真相源：user_margins（充值回调 rechargeToken、提现 applyWithdrawal、
    // 佣金结算全都写它），单位「分」——充值落的是 orders.amount，而 orders.amount 是分。
    //
    // 修前这里读 user_token_balance：那张表在本仓除本节外**零引用**，没有任何入账写入点
    // （充值不进它、佣金不进它）⇒ 对普通用户永远是空行，买课恒回 402「余额不足」，
    // 哪怕钱包里明明有钱。即便有行，比较值与扣减量用的都是元（coursePrice）而余额是分，
    // 也会少扣 99%。
    //
    // 现复用仓内那份守卫式原子扣减（条件 UPDATE 内联 token_quantity >= quantity + RETURNING，
    // 同事务写流水），不再在本路由保留第二套算法（§0.6 单一真相源）。
    const priceCents = Math.round(coursePrice * 100)
    // F-153:余额购买必须落一笔已支付课程订单(`edu_orders`),否则付费课播放/报名闸
    // 找不到任何付费凭证(旧实现只扣余额,既不写订单也不写报名,付费用户反而看不了)。
    const pendingOrder = await createOrder({
      orderNo,
      userId,
      orderType: 'course',
      targetId: course.id,
      targetTitle: course.title,
      quantity: 1,
      originalPrice: coursePrice.toFixed(2),
      discountAmount: '0.00',
      payAmount: coursePrice.toFixed(2),
      payType: 'balance',
    })
    let paidBalance: number | null = null
    try {
      const deducted = await deductToken(userId, priceCents, `course buy: ${course.title}`, orderNo)
      paidBalance = deducted.balanceAfter
    } catch (e) {
      const message = (e as Error).message || ''
      if (!message.includes('Token 余额不足')) {
        request.log.error({ err: e, userId, courseId: course.id }, '课程购买扣减失败')
      }
      paidBalance = null
    }
    if (paidBalance === null) {
      // 扣款失败:取消刚落的 pending 订单,不把未付款的脏单留在账上
      try {
        await cancelOrder(pendingOrder.id)
      } catch (e) {
        request.log.error({ err: e, orderNo }, '课程购买失败后取消 pending 订单失败')
      }
      return reply.status(402).send(error(402, '余额不足'))
    }
    try {
      await updateOrderStatus(orderNo, 'paid', 'pending', userId)
      await signUpLesson(course.id, userId)
    } catch (e) {
      // 已扣款但权益落库失败:保留已支付订单线索并显式报错,不谎报成功
      request.log.error(
        { err: e, userId, courseId: course.id, orderNo },
        '课程购买已扣款但权益落库失败',
      )
      return reply.status(500).send(error(500, '购买已扣款,但权益开通失败,请联系客服'))
    }
    return reply.send(
      success({
        orderId: orderNo,
        orderNo,
        amount: coursePrice,
        status: 'paid',
        courseTitle: course.title,
      }),
    )
  })

  // ==========================================================================
  // /privacy + /contact (2 个,公开内容页,无需鉴权)
  // ==========================================================================
  server.get('/privacy', async (_request, reply) => {
    return reply.send(
      success({
        content:
          '隐私政策\n\n我们重视您的隐私。本隐私政策说明我们如何收集、使用和保护您的个人信息。\n\n1. 信息收集：我们收集您在注册、使用服务时提供的信息，包括但不限于昵称、头像、联系方式等。\n2. 信息使用：您的信息仅用于提供服务、优化体验和客户支持。\n3. 信息保护：我们采用业界标准的安全措施保护您的个人信息。\n4. 联系我们：如您对隐私政策有任何疑问，请发送邮件至 IHUI-AI@aizhs.top。\n\n更新日期：2026 年 1 月 1 日',
      }),
    )
  })

  // GET /about - 关于页正文。**不是空桩**：与上面 /privacy、/contact 两条硬编码文案不同源，
  // 这里读 docs 表里 admin 已发布的 about-us 文档(与 admin-content-routes 的 /about-us 同一类别、
  // 同一份数据)，没有已发布文档时如实 404 而不是编一段话给端上。
  server.get('/about', async (_request, reply) => {
    const { docs } = await import('@ihui/database')
    const [doc] = await dbRead
      .select({
        title: docs.title,
        content: docs.content,
        slug: docs.slug,
        updatedAt: docs.updatedAt,
      })
      .from(docs)
      .where(and(eq(docs.category, 'about-us'), eq(docs.status, 'published')))
      .orderBy(asc(docs.sortOrder), desc(docs.updatedAt))
      .limit(1)
    if (!doc) return reply.status(404).send(error(404, '关于页内容尚未发布'))
    return reply.send(success({ doc }))
  })

  server.get('/contact', async (_request, reply) => {
    return reply.send(
      success({
        phone: '400-000-0000',
        email: 'IHUI-AI@aizhs.top',
        address: '中国北京',
      }),
    )
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
