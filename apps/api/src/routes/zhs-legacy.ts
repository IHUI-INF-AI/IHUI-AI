// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyInstance, FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { db } from '../db/index.js'
import {
  zhsCourse,
  zhsCourseVideo,
  zhsCategoryDictionary,
  zhsEducationPlatform,
  zhsCoursePay,
  zhsCoursePayLog,
  zhsCoursePlatformLog,
  zhsUserVideoComment,
  zhsUserVideoLog,
  zhsUserPlatform,
  zhsOperateTokenFlow,
} from '@ihui/database'
import { eq, sql, and, desc, ilike, inArray } from 'drizzle-orm'
import { toYuanDecimal } from '../utils/money.js'
import { requireAdmin } from '../plugins/require-permission.js'
import { error, success } from '../utils/response.js'

const pageQuery = {
  // P1 修复(2026-08-06): 分页 pageSize 补上限
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
}

/** 解析单 ID 或逗号分隔的批量 ID；含非法值时返回 null */
function parseIdList(raw: string): number[] | null {
  const ids = raw.split(',').map((part) => Number(part.trim()))
  if (ids.length === 0 || ids.some((n) => !Number.isInteger(n) || n < 1)) return null
  return [...new Set(ids)]
}

/**
 * ZHS 遗留管理端路由（前缀 /api/admin/zhs-legacy）。
 *
 * 从 zhs-course.ts 拆出，仅保留管理端独有端点（videos/platforms/pay/comments/logs/user-platform）。
 * 用户端课程 CRUD 端点已删除（与 learn.ts 重复）。
 */
export const zhsLegacyRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  fastify.addHook('preHandler', requireAdmin)

  const videoIdParam = z.object({ video_id: z.string() })
  const categoryIdParam = z.object({ category_id: z.string() })
  const codeParam = z.object({ code: z.string() })
  const platformIdParam = z.object({ platform_id: z.string() })
  const commentIdParam = z.object({ comment_id: z.string() })

  // ========== 课程 CRUD（zhs_course，后台课程管理） ==========
  fastify.get('/courses', async (request) => {
    const { page, pageSize, title, search, stage, label, creator, status } = z
      .object({
        ...pageQuery,
        title: z.string().optional(),
        search: z.string().optional(),
        stage: z.string().optional(),
        label: z.string().optional(),
        creator: z.string().optional(),
        status: z.enum(['active', 'trash']).optional(),
      })
      .parse(request.query)
    // 回收站与课程列表共用同一条 zhs_course 查询：status=trash 只看软删行(is_del=1)，
    // 默认只看未删除行，避免回收站把在架课程混进来。
    const conditions = [eq(zhsCourse.isDel, status === 'trash' ? 1 : 0)]
    const titleKeyword = title?.trim() || search?.trim()
    if (titleKeyword) conditions.push(ilike(zhsCourse.title, `%${titleKeyword}%`))
    if (stage?.trim()) conditions.push(eq(zhsCourse.stage, stage.trim()))
    if (label?.trim()) conditions.push(ilike(zhsCourse.label, `%${label.trim()}%`))
    if (creator?.trim()) conditions.push(ilike(zhsCourse.creator, `%${creator.trim()}%`))
    const where = and(...conditions)
    const list = await db
      .select()
      .from(zhsCourse)
      .where(where)
      .orderBy(desc(zhsCourse.id))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(zhsCourse)
      .where(where)
    return { list, total: total[0]?.count ?? 0, page: Number(page), pageSize: Number(pageSize) }
  })

  fastify.post('/courses', async (request, reply) => {
    const body = z
      .object({
        title: z.string().min(1).max(200),
        subtitle: z.string().nullable().optional(),
        content: z.string().nullable().optional(),
        remark: z.string().nullable().optional(),
        remarkFile: z.string().nullable().optional(),
        binding: z.string().nullable().optional(),
        stage: z.string().nullable().optional(),
        label: z.string().nullable().optional(),
        creator: z.string().nullable().optional(),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsCourse)
      .values({
        title: body.title.trim(),
        subtitle: body.subtitle ?? null,
        content: body.content ?? null,
        remark: body.remark ?? null,
        remarkFile: body.remarkFile ?? null,
        binding: body.binding ?? null,
        stage: body.stage ?? null,
        label: body.label ?? null,
        creator: body.creator ?? null,
      })
      .returning()
    return reply.code(201).send(created)
  })

  fastify.put('/courses/:id', async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int().min(1) }).parse(request.params)
    const body = z
      .object({
        title: z.string().min(1).max(200).optional(),
        subtitle: z.string().nullable().optional(),
        content: z.string().nullable().optional(),
        remark: z.string().nullable().optional(),
        remarkFile: z.string().nullable().optional(),
        binding: z.string().nullable().optional(),
        stage: z.string().nullable().optional(),
        label: z.string().nullable().optional(),
        creator: z.string().nullable().optional(),
      })
      .parse(request.body)
    const [updated] = await db
      .update(zhsCourse)
      .set({
        ...(body.title !== undefined && { title: body.title.trim() }),
        ...(body.subtitle !== undefined && { subtitle: body.subtitle }),
        ...(body.content !== undefined && { content: body.content }),
        ...(body.remark !== undefined && { remark: body.remark }),
        ...(body.remarkFile !== undefined && { remarkFile: body.remarkFile }),
        ...(body.binding !== undefined && { binding: body.binding }),
        ...(body.stage !== undefined && { stage: body.stage }),
        ...(body.label !== undefined && { label: body.label }),
        ...(body.creator !== undefined && { creator: body.creator }),
        updatedAt: new Date(),
      })
      .where(and(eq(zhsCourse.id, id), eq(zhsCourse.isDel, 0)))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '课程不存在'))
    return updated
  })

  fastify.delete('/courses/:id', async (request, reply) => {
    const { id: rawId } = z.object({ id: z.string().min(1) }).parse(request.params)
    const ids = parseIdList(rawId)
    if (!ids) return reply.status(400).send(error(400, '无效的 ID'))
    const removed = await db
      .update(zhsCourse)
      .set({
        isDel: 1,
        updatedAt: new Date(),
      })
      .where(and(inArray(zhsCourse.id, ids), eq(zhsCourse.isDel, 0)))
      .returning({ id: zhsCourse.id })
    return { deleted: removed.length > 0, count: removed.length }
  })

  // 回收站恢复：只允许恢复 is_del=1 的行，避免把在架课程误当回收站记录。
  fastify.post('/courses/:id/restore', async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int().min(1) }).parse(request.params)
    const [restored] = await db
      .update(zhsCourse)
      .set({ isDel: 0, updatedAt: new Date() })
      .where(and(eq(zhsCourse.id, id), eq(zhsCourse.isDel, 1)))
      .returning()
    if (!restored) return reply.status(404).send(error(404, '回收站中不存在该课程'))
    return { restored: true, course: restored }
  })

  // 回收站彻底删除：只允许清除已在回收站(is_del=1)的课程，防止绕过软删直接抹掉在架课程。
  fastify.delete('/courses/:id/purge', async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int().min(1) }).parse(request.params)
    const removed = await db
      .delete(zhsCourse)
      .where(and(eq(zhsCourse.id, id), eq(zhsCourse.isDel, 1)))
      .returning({ id: zhsCourse.id })
    if (removed.length === 0) return reply.status(404).send(error(404, '回收站中不存在该课程'))
    return { deleted: true, id }
  })

  // ========== 课程视频 CRUD (10端点) ==========
  // 视频列表
  fastify.get('/videos', async (request) => {
    const { courseId, page, pageSize, status, keyword, title, stage, label, creator } = z
      .object({
        ...pageQuery,
        courseId: z.coerce.number().optional(),
        status: z.coerce.number().optional(),
        keyword: z.string().optional(),
        title: z.string().optional(),
        stage: z.string().optional(),
        label: z.string().optional(),
        creator: z.string().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (courseId) conditions.push(eq(zhsCourseVideo.courseId, Number(courseId)))
    if (status !== undefined) conditions.push(eq(zhsCourseVideo.status, Number(status)))
    const titleKeyword = title || keyword
    if (titleKeyword)
      conditions.push(sql`${zhsCourseVideo.title} ILIKE ${`%${titleKeyword}%`}`)
    if (stage) conditions.push(eq(zhsCourseVideo.stage, stage))
    if (label) conditions.push(sql`${zhsCourseVideo.label} ILIKE ${`%${label}%`}`)
    if (creator) conditions.push(sql`${zhsCourseVideo.creator} ILIKE ${`%${creator}%`}`)
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsCourseVideo)
      .where(where)
      .orderBy(desc(zhsCourseVideo.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(zhsCourseVideo)
      .where(where)
    return { list, total: total[0]?.count ?? 0, page: Number(page), pageSize: Number(pageSize) }
  })

  // 我的视频（静态路由，须在 /:video_id 之前注册）
  fastify.get('/videos/my', async (request) => {
    const { userUuid, courseId, page, pageSize } = z
      .object({
        ...pageQuery,
        userUuid: z.string(),
        courseId: z.coerce.number().optional(),
      })
      .parse(request.query)
    const conditions = [eq(zhsCourseVideo.creator, userUuid)]
    if (courseId) conditions.push(eq(zhsCourseVideo.courseId, Number(courseId)))
    const list = await db
      .select()
      .from(zhsCourseVideo)
      .where(and(...conditions))
      .orderBy(desc(zhsCourseVideo.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return { list, total: list.length, page: Number(page), pageSize: Number(pageSize) }
  })

  // 视频详情
  fastify.get('/videos/:video_id', async (request, reply) => {
    const { video_id } = videoIdParam.parse(request.params)
    const result = await db
      .select()
      .from(zhsCourseVideo)
      .where(eq(zhsCourseVideo.id, Number(video_id)))
      .limit(1)
    if (!result[0]) return reply.status(404).send(error(404, '视频不存在'))
    return result[0]
  })

  // 创建视频
  fastify.post('/videos/create', async (request, reply) => {
    const body = z
      .object({
        courseId: z.number().int().default(0),
        videoPath: z.string().default(''),
        title: z.string().max(200).optional(),
        subtitle: z.string().nullable().optional(),
        content: z.string().nullable().optional(),
        remark: z.string().nullable().optional(),
        binding: z.string().nullable().optional(),
        duration: z.number().int().nullable().optional(),
        adjunctUrl: z.string().nullable().optional(),
        isPay: z.number().int().default(0),
        amount: z.number().nullable().optional(),
        sort: z.number().int().default(0),
        status: z.number().int().optional(),
        auditStatus: z.number().int().optional(),
        stage: z.union([z.string(), z.number()]).transform(String).nullable().optional(),
        creator: z.string().nullable().optional(),
        lecturer: z.string().nullable().optional(),
        label: z.string().nullable().optional(),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsCourseVideo)
      .values({
        courseId: body.courseId,
        videoPath: body.videoPath,
        title: body.title,
        subtitle: body.subtitle,
        content: body.content,
        remark: body.remark,
        binding: body.binding,
        duration: body.duration,
        adjunctUrl: body.adjunctUrl,
        isPay: body.isPay,
        amount: body.amount === undefined || body.amount === null ? body.amount : toYuanDecimal(body.amount),
        sort: body.sort,
        status: body.status,
        auditStatus: body.auditStatus,
        stage: body.stage,
        creator: body.creator,
        lecturer: body.lecturer,
        label: body.label,
      })
      .returning()
    return reply.code(201).send(created)
  })

  // 批量创建视频
  fastify.post('/videos/batch', async (request, reply) => {
    const body = z
      .object({
        videos: z
          .array(
            z.object({
              courseId: z.number().int(),
              videoPath: z.string().min(1),
              title: z.string().max(200).optional(),
              duration: z.number().int().optional(),
              sort: z.number().int().default(0),
              creator: z.string().optional(),
              lecturer: z.string().optional(),
            }),
          )
          .max(100),
      })
      .parse(request.body)
    const created = await db.insert(zhsCourseVideo).values(body.videos).returning()
    return reply.code(201).send(success({ created: created.length, list: created }))
  })

  // 更新视频
  fastify.put('/videos/:video_id', async (request, reply) => {
    const { video_id } = videoIdParam.parse(request.params)
    const body = z
      .object({
        title: z.string().max(200).optional(),
        subtitle: z.string().nullable().optional(),
        content: z.string().nullable().optional(),
        remark: z.string().nullable().optional(),
        videoPath: z.string().optional(),
        binding: z.string().nullable().optional(),
        duration: z.number().int().nullable().optional(),
        adjunctUrl: z.string().nullable().optional(),
        isPay: z.number().int().optional(),
        amount: z.number().nullable().optional(),
        status: z.number().int().optional(),
        sort: z.number().int().optional(),
        lecturer: z.string().nullable().optional(),
        label: z.string().nullable().optional(),
        creator: z.string().nullable().optional(),
        stage: z.union([z.string(), z.number()]).transform(String).nullable().optional(),
        auditStatus: z.number().int().optional(),
      })
      .parse(request.body)
    const [updated] = await db
      .update(zhsCourseVideo)
      .set({
        ...(body.title !== undefined && { title: body.title }),
        ...(body.subtitle !== undefined && { subtitle: body.subtitle }),
        ...(body.content !== undefined && { content: body.content }),
        ...(body.remark !== undefined && { remark: body.remark }),
        ...(body.videoPath !== undefined && { videoPath: body.videoPath }),
        ...(body.binding !== undefined && { binding: body.binding }),
        ...(body.duration !== undefined && { duration: body.duration }),
        ...(body.adjunctUrl !== undefined && { adjunctUrl: body.adjunctUrl }),
        ...(body.isPay !== undefined && { isPay: body.isPay }),
        ...(body.amount !== undefined && {
          amount: body.amount === null ? null : toYuanDecimal(body.amount),
        }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.sort !== undefined && { sort: body.sort }),
        ...(body.lecturer !== undefined && { lecturer: body.lecturer }),
        ...(body.label !== undefined && { label: body.label }),
        ...(body.creator !== undefined && { creator: body.creator }),
        ...(body.stage !== undefined && { stage: body.stage }),
        ...(body.auditStatus !== undefined && { auditStatus: body.auditStatus }),
        updatedAt: new Date(),
      })
      .where(eq(zhsCourseVideo.id, Number(video_id)))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '视频不存在'))
    return updated
  })

  // 删除视频（支持单 ID 与逗号分隔批量 ID）
  fastify.delete('/videos/:video_id', async (request, reply) => {
    const { video_id } = videoIdParam.parse(request.params)
    const ids = parseIdList(video_id)
    if (!ids) return reply.status(400).send(error(400, '无效的 ID'))
    const removed = await db
      .delete(zhsCourseVideo)
      .where(inArray(zhsCourseVideo.id, ids))
      .returning({ id: zhsCourseVideo.id })
    return { deleted: removed.length > 0, count: removed.length }
  })

  // 移动视频（调整课程归属）
  fastify.post('/videos/:video_id/move', async (request, reply) => {
    const { video_id } = videoIdParam.parse(request.params)
    const { courseId } = z.object({ courseId: z.number().int() }).parse(request.body)
    const [updated] = await db
      .update(zhsCourseVideo)
      .set({ courseId, updatedAt: new Date() })
      .where(eq(zhsCourseVideo.id, Number(video_id)))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '视频不存在'))
    return updated
  })

  // 发布视频
  fastify.post('/videos/:video_id/issue', async (request, reply) => {
    const { video_id } = videoIdParam.parse(request.params)
    const [updated] = await db
      .update(zhsCourseVideo)
      .set({ status: 1, auditStatus: 1, updatedAt: new Date() })
      .where(eq(zhsCourseVideo.id, Number(video_id)))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '视频不存在'))
    return updated
  })

  // POST /videos - 创建视频别名（兼容前端 POST ${API}）
  fastify.post('/videos', async (request, reply) => {
    const body = z
      .object({
        courseId: z.number().int().default(0),
        videoPath: z.string().default(''),
        title: z.string().max(200).optional(),
        subtitle: z.string().nullable().optional(),
        content: z.string().nullable().optional(),
        remark: z.string().nullable().optional(),
        binding: z.string().nullable().optional(),
        duration: z.number().int().nullable().optional(),
        adjunctUrl: z.string().nullable().optional(),
        isPay: z.number().int().default(0),
        amount: z.number().nullable().optional(),
        sort: z.number().int().default(0),
        status: z.number().int().optional(),
        auditStatus: z.number().int().optional(),
        stage: z.union([z.string(), z.number()]).transform(String).nullable().optional(),
        creator: z.string().nullable().optional(),
        lecturer: z.string().nullable().optional(),
        label: z.string().nullable().optional(),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsCourseVideo)
      .values({
        courseId: body.courseId,
        videoPath: body.videoPath,
        title: body.title,
        subtitle: body.subtitle,
        content: body.content,
        remark: body.remark,
        binding: body.binding,
        duration: body.duration,
        adjunctUrl: body.adjunctUrl,
        isPay: body.isPay,
        amount: body.amount === undefined || body.amount === null ? body.amount : toYuanDecimal(body.amount),
        sort: body.sort,
        status: body.status,
        auditStatus: body.auditStatus,
        stage: body.stage,
        creator: body.creator,
        lecturer: body.lecturer,
        label: body.label,
      })
      .returning()
    return reply.code(201).send(created)
  })

  // ========== 课程分类 (2端点) ==========
  // 分类列表
  fastify.get('/categories', async (request) => {
    const { type, parentId, status } = z
      .object({
        type: z.string().optional(),
        parentId: z.coerce.number().optional(),
        status: z.coerce.number().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (type) conditions.push(eq(zhsCategoryDictionary.type, type))
    if (parentId !== undefined)
      conditions.push(eq(zhsCategoryDictionary.parentId, Number(parentId)))
    if (status !== undefined) conditions.push(eq(zhsCategoryDictionary.status, Number(status)))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsCategoryDictionary)
      .where(where)
      .orderBy(desc(zhsCategoryDictionary.sort))
    return { list }
  })

  // 父级分类链
  fastify.get('/categories/:category_id/parent', async (request) => {
    const { category_id } = categoryIdParam.parse(request.params)
    const chain: (typeof zhsCategoryDictionary.$inferSelect)[] = []
    let currentId = Number(category_id)
    for (let i = 0; i < 10 && currentId > 0; i++) {
      const result = await db
        .select()
        .from(zhsCategoryDictionary)
        .where(eq(zhsCategoryDictionary.id, currentId))
        .limit(1)
      if (!result[0]) break
      chain.unshift(result[0])
      currentId = result[0].parentId
    }
    return { chain }
  })

  // ========== 教育平台 (5端点) ==========
  // 平台列表
  fastify.get('/platforms', async (request) => {
    const { status, keyword } = z
      .object({ status: z.coerce.number().optional(), keyword: z.string().optional() })
      .parse(request.query)
    const conditions = []
    if (status !== undefined) conditions.push(eq(zhsEducationPlatform.status, Number(status)))
    if (keyword) conditions.push(sql`${zhsEducationPlatform.name} ILIKE ${`%${keyword}%`}`)
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsEducationPlatform)
      .where(where)
      .orderBy(desc(zhsEducationPlatform.sort))
    return { list }
  })

  // 平台详情（按 code）
  fastify.get('/platforms/:code', async (request, reply) => {
    const { code } = codeParam.parse(request.params)
    const result = await db
      .select()
      .from(zhsEducationPlatform)
      .where(eq(zhsEducationPlatform.code, code))
      .limit(1)
    if (!result[0]) return reply.status(404).send(error(404, '平台不存在'))
    return result[0]
  })

  // 创建平台
  fastify.post('/platforms/create', async (request, reply) => {
    const body = z
      .object({
        code: z.string().min(1).max(50),
        name: z.string().min(1).max(100),
        domain: z.string().max(200).optional(),
        remark: z.string().optional(),
        binding: z.string().optional(),
        filePath: z.string().optional(),
        type: z.number().int().optional(),
        sort: z.number().int().default(0),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsEducationPlatform)
      .values({
        code: body.code,
        name: body.name,
        domain: body.domain,
        remark: body.remark,
        binding: body.binding,
        filePath: body.filePath,
        type: body.type,
        sort: body.sort,
      })
      .returning()
    return reply.code(201).send(created)
  })

  // 更新平台
  fastify.put('/platforms/:platform_id', async (request, reply) => {
    const { platform_id } = platformIdParam.parse(request.params)
    const body = z
      .object({
        name: z.string().max(100).optional(),
        domain: z.string().max(200).optional(),
        remark: z.string().optional(),
        binding: z.string().optional(),
        filePath: z.string().optional(),
        type: z.number().int().optional(),
        status: z.number().int().optional(),
        sort: z.number().int().optional(),
        isHidden: z.number().int().optional(),
      })
      .parse(request.body)
    const [updated] = await db
      .update(zhsEducationPlatform)
      .set({
        ...(body.name !== undefined && { name: body.name }),
        ...(body.domain !== undefined && { domain: body.domain }),
        ...(body.remark !== undefined && { remark: body.remark }),
        ...(body.binding !== undefined && { binding: body.binding }),
        ...(body.filePath !== undefined && { filePath: body.filePath }),
        ...(body.type !== undefined && { type: body.type }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.sort !== undefined && { sort: body.sort }),
        ...(body.isHidden !== undefined && { isHidden: body.isHidden }),
        updatedAt: new Date(),
      })
      .where(eq(zhsEducationPlatform.id, Number(platform_id)))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '平台不存在'))
    return updated
  })

  // 删除平台（软删除）
  fastify.delete('/platforms/:platform_id', async (request) => {
    const { platform_id } = platformIdParam.parse(request.params)
    const removed = await db
      .update(zhsEducationPlatform)
      .set({
        isDel: 1,
        updatedAt: new Date(),
      })
      .where(eq(zhsEducationPlatform.id, Number(platform_id)))
      .returning({ id: zhsEducationPlatform.id })
    return { deleted: removed.length > 0 }
  })

  // ========== 课程支付 (8端点) ==========
  // 创建支付
  fastify.post('/pay', async (request, reply) => {
    const body = z
      .object({
        courseId: z.number().int().min(1),
        userUuid: z.string().trim().min(1).max(64),
        orderNo: z.string().trim().max(64).optional(),
        amount: z.number().int().min(0).default(0),
        status: z.number().int().min(0).max(2).default(0),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsCoursePay)
      .values({
        courseId: body.courseId,
        userUuid: body.userUuid,
        orderNo: body.orderNo || null,
        amount: body.amount,
        status: body.status,
      })
      .returning()
    if (!created) return reply.status(500).send(error(500, '创建支付记录失败'))
    await db.insert(zhsCoursePayLog).values({
      payId: created.id,
      action: 'create',
      detail: `用户 ${body.userUuid} 创建支付订单`,
    })
    return reply.code(201).send(created)
  })

  // 支付列表
  fastify.get('/pay', async (request) => {
    const { page, pageSize, courseId, userUuid, status } = z
      .object({
        ...pageQuery,
        courseId: z.coerce.number().optional(),
        userUuid: z.string().optional(),
        status: z.coerce.number().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (courseId) conditions.push(eq(zhsCoursePay.courseId, Number(courseId)))
    if (userUuid) conditions.push(eq(zhsCoursePay.userUuid, userUuid))
    if (status !== undefined) conditions.push(eq(zhsCoursePay.status, Number(status)))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsCoursePay)
      .where(where)
      .orderBy(desc(zhsCoursePay.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(zhsCoursePay)
      .where(where)
    return { list, total: total[0]?.count ?? 0, page: Number(page), pageSize: Number(pageSize) }
  })

  // 更新支付
  fastify.put('/pay/:id', async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int() }).parse(request.params)
    const body = z
      .object({
        courseId: z.number().int().min(1).optional(),
        userUuid: z.string().trim().min(1).max(64).optional(),
        orderNo: z.string().trim().max(64).nullable().optional(),
        amount: z.number().int().min(0).optional(),
        status: z.number().int().min(0).max(2).optional(),
      })
      .parse(request.body)
    const [updated] = await db
      .update(zhsCoursePay)
      .set({
        ...(body.courseId !== undefined && { courseId: body.courseId }),
        ...(body.userUuid !== undefined && { userUuid: body.userUuid }),
        ...(body.orderNo !== undefined && { orderNo: body.orderNo || null }),
        ...(body.amount !== undefined && { amount: body.amount }),
        ...(body.status !== undefined && { status: body.status }),
        updatedAt: new Date(),
      })
      .where(eq(zhsCoursePay.id, id))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '支付记录不存在'))
    return updated
  })

  // 删除支付
  fastify.delete('/pay/:id', async (request) => {
    const { id } = z.object({ id: z.coerce.number().int() }).parse(request.params)
    const removed = await db
      .delete(zhsCoursePay)
      .where(eq(zhsCoursePay.id, id))
      .returning({ id: zhsCoursePay.id })
    return { deleted: removed.length > 0 }
  })

  // 支付日志列表
  fastify.get('/pay-logs', async (request) => {
    const { payId, action, detail, page, pageSize } = z
      .object({
        ...pageQuery,
        payId: z.coerce.number().int().optional(),
        action: z.string().optional(),
        detail: z.string().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (payId) conditions.push(eq(zhsCoursePayLog.payId, Number(payId)))
    if (action?.trim()) conditions.push(ilike(zhsCoursePayLog.action, `%${action.trim()}%`))
    if (detail?.trim()) conditions.push(ilike(zhsCoursePayLog.detail, `%${detail.trim()}%`))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsCoursePayLog)
      .where(where)
      .orderBy(desc(zhsCoursePayLog.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(zhsCoursePayLog)
      .where(where)
    return {
      list,
      total: total[0]?.count ?? 0,
      page: Number(page),
      pageSize: Number(pageSize),
    }
  })

  // 创建支付日志
  fastify.post('/pay-logs', async (request, reply) => {
    const body = z
      .object({
        payId: z.number().int().min(1),
        action: z.string().trim().min(1).max(32),
        detail: z.string().optional(),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsCoursePayLog)
      .values({ payId: body.payId, action: body.action, detail: body.detail || null })
      .returning()
    return reply.code(201).send(created)
  })

  // 更新支付日志
  fastify.put('/pay-logs/:id', async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int() }).parse(request.params)
    const body = z
      .object({
        payId: z.number().int().min(1).optional(),
        action: z.string().trim().min(1).max(32).optional(),
        detail: z.string().optional(),
      })
      .parse(request.body)
    const [updated] = await db
      .update(zhsCoursePayLog)
      .set({
        ...(body.payId !== undefined && { payId: body.payId }),
        ...(body.action && { action: body.action }),
        ...(body.detail !== undefined && { detail: body.detail || null }),
        updatedAt: new Date(),
      })
      .where(eq(zhsCoursePayLog.id, id))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '支付日志不存在'))
    return updated
  })

  // 删除支付日志（支持单 ID 与逗号分隔批量 ID）
  fastify.delete('/pay-logs/:id', async (request, reply) => {
    const { id: rawId } = z.object({ id: z.string().min(1) }).parse(request.params)
    const ids = parseIdList(rawId)
    if (!ids) return reply.status(400).send(error(400, '无效的 ID'))
    const removed = await db
      .delete(zhsCoursePayLog)
      .where(inArray(zhsCoursePayLog.id, ids))
      .returning({ id: zhsCoursePayLog.id })
    return { deleted: removed.length > 0, count: removed.length }
  })

  // ========== 课程评论 (4端点) ==========
  // 评论列表
  fastify.get('/comments', async (request) => {
    const { videoId, page, pageSize, status } = z
      .object({
        ...pageQuery,
        videoId: z.coerce.number().optional(),
        status: z.coerce.number().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (videoId) conditions.push(eq(zhsUserVideoComment.videoId, Number(videoId)))
    if (status !== undefined) conditions.push(eq(zhsUserVideoComment.status, Number(status)))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsUserVideoComment)
      .where(where)
      .orderBy(desc(zhsUserVideoComment.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return { list, page: Number(page), pageSize: Number(pageSize) }
  })

  // 创建评论
  fastify.post('/comments/create', async (request, reply) => {
    const body = z
      .object({
        videoId: z.number().int(),
        userUuid: z.string().min(1),
        content: z.string().min(1),
        parentId: z.number().int().default(0),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsUserVideoComment)
      .values({
        videoId: body.videoId,
        userUuid: body.userUuid,
        content: body.content,
        parentId: body.parentId,
      })
      .returning()
    return reply.code(201).send(created)
  })

  // 父评论列表
  fastify.get('/comments/parent', async (request) => {
    const { videoId, page, pageSize } = z
      .object({
        ...pageQuery,
        videoId: z.coerce.number().optional(),
      })
      .parse(request.query)
    const list = await db
      .select()
      .from(zhsUserVideoComment)
      .where(
        and(
          eq(zhsUserVideoComment.videoId, Number(videoId)),
          eq(zhsUserVideoComment.parentId, 0),
          eq(zhsUserVideoComment.status, 1),
        ),
      )
      .orderBy(desc(zhsUserVideoComment.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return { list, page: Number(page), pageSize: Number(pageSize) }
  })

  // 删除评论（软删除）
  fastify.delete('/comments/:comment_id', async (request) => {
    const { comment_id } = commentIdParam.parse(request.params)
    const removed = await db
      .update(zhsUserVideoComment)
      .set({ status: 0, updatedAt: new Date() })
      .where(eq(zhsUserVideoComment.id, Number(comment_id)))
      .returning({ id: zhsUserVideoComment.id })
    return { deleted: removed.length > 0 }
  })

  // ========== 视频日志 (2端点) ==========
  // 记录视频日志
  fastify.post('/video-log', async (request, reply) => {
    const body = z
      .object({
        videoId: z.number().int(),
        userUuid: z.string().min(1),
        action: z.string().min(1).max(32),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsUserVideoLog)
      .values({
        videoId: body.videoId,
        userUuid: body.userUuid,
        action: body.action,
      })
      .returning()
    return reply.code(201).send(created)
  })

  // 视频日志列表
  fastify.get('/video-log/list', async (request) => {
    const { videoId, userUuid, action, page, pageSize } = z
      .object({
        ...pageQuery,
        videoId: z.coerce.number().optional(),
        userUuid: z.string().optional(),
        action: z.string().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (videoId) conditions.push(eq(zhsUserVideoLog.videoId, Number(videoId)))
    if (userUuid) conditions.push(eq(zhsUserVideoLog.userUuid, userUuid))
    if (action) conditions.push(eq(zhsUserVideoLog.action, action))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsUserVideoLog)
      .where(where)
      .orderBy(desc(zhsUserVideoLog.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return { list, page: Number(page), pageSize: Number(pageSize) }
  })

  // ========== 操作日志 (5端点) ==========
  // Token 操作日志列表
  fastify.get('/operate/list', async (request) => {
    const { userId, type, page, pageSize } = z
      .object({
        ...pageQuery,
        userId: z.string().optional(),
        type: z.coerce.number().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (userId) conditions.push(eq(zhsOperateTokenFlow.userId, userId))
    if (type !== undefined) conditions.push(eq(zhsOperateTokenFlow.type, Number(type)))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsOperateTokenFlow)
      .where(where)
      .orderBy(desc(zhsOperateTokenFlow.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return { list, page: Number(page), pageSize: Number(pageSize) }
  })

  // 平台操作日志列表
  fastify.get('/platform-logs', async (request) => {
    const { courseId, platformId, page, pageSize } = z
      .object({
        ...pageQuery,
        courseId: z.coerce.number().optional(),
        platformId: z.coerce.number().optional(),
      })
      .parse(request.query)
    const conditions = []
    if (courseId) conditions.push(eq(zhsCoursePlatformLog.courseId, Number(courseId)))
    if (platformId) conditions.push(eq(zhsCoursePlatformLog.platformId, Number(platformId)))
    const where = conditions.length ? and(...conditions) : sql`TRUE`
    const list = await db
      .select()
      .from(zhsCoursePlatformLog)
      .where(where)
      .orderBy(desc(zhsCoursePlatformLog.createdAt))
      .limit(Number(pageSize))
      .offset((Number(page) - 1) * Number(pageSize))
    return { list, page: Number(page), pageSize: Number(pageSize) }
  })

  // 创建平台日志
  fastify.post('/platform-logs', async (request, reply) => {
    const body = z
      .object({
        courseId: z.number().int(),
        platformId: z.number().int(),
        action: z.string().min(1).max(32),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsCoursePlatformLog)
      .values({ courseId: body.courseId, platformId: body.platformId, action: body.action })
      .returning()
    return reply.code(201).send(created)
  })

  // 更新平台日志
  fastify.put('/platform-logs/:id', async (request, reply) => {
    const { id } = z.object({ id: z.coerce.number().int() }).parse(request.params)
    const body = z.object({ action: z.string().min(1).max(32).optional() }).parse(request.body)
    const [updated] = await db
      .update(zhsCoursePlatformLog)
      .set({ ...(body.action && { action: body.action }), updatedAt: new Date() })
      .where(eq(zhsCoursePlatformLog.id, id))
      .returning()
    if (!updated) return reply.status(404).send(error(404, '平台日志不存在'))
    return updated
  })

  // 删除平台日志
  fastify.delete('/platform-logs/:id', async (request) => {
    const { id } = z.object({ id: z.coerce.number().int() }).parse(request.params)
    const removed = await db
      .delete(zhsCoursePlatformLog)
      .where(eq(zhsCoursePlatformLog.id, id))
      .returning({ id: zhsCoursePlatformLog.id })
    return { deleted: removed.length > 0 }
  })

  // ========== 用户平台 (3端点) ==========
  // 绑定用户平台
  fastify.post('/user-platform/bind', async (request, reply) => {
    const body = z
      .object({
        userUuid: z.string().min(1),
        platformId: z.number().int(),
      })
      .parse(request.body)
    const [created] = await db
      .insert(zhsUserPlatform)
      .values({
        userUuid: body.userUuid,
        platformId: body.platformId,
      })
      .returning()
    return reply.code(201).send(created)
  })

  // 解绑用户平台
  fastify.delete('/user-platform/unbind', async (request) => {
    const { userUuid, platformId } = z
      .object({ userUuid: z.string(), platformId: z.coerce.number().optional() })
      .parse(request.query)
    await db
      .delete(zhsUserPlatform)
      .where(
        and(
          eq(zhsUserPlatform.userUuid, userUuid),
          eq(zhsUserPlatform.platformId, Number(platformId)),
        ),
      )
    return { unbind: true }
  })

  // 我的平台
  fastify.get('/user-platform/my', async (request) => {
    const { userUuid } = z.object({ userUuid: z.string() }).parse(request.query)
    const list = await db
      .select()
      .from(zhsUserPlatform)
      .where(and(eq(zhsUserPlatform.userUuid, userUuid), eq(zhsUserPlatform.status, 1)))
    return { list }
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
