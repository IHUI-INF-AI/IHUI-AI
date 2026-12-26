// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 教育业务路由(从原 frontend-stub-admin-routes.ts 拆分)。
 * 含:公告批量更新 / 证书模板批量更新 / 班级成员 / 课时报名重试。
 * 路径前缀:/admin/messages, /admin/certificates, /admin/edu, /admin/learn
 */
import type { FastifyPluginAsync, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { and, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm'
import { db } from '../../db/index.js'
import {
  eduAnnouncements,
  certificateTemplates,
  eduClassesMembers,
  lessonSignUps,
  lessons,
  roles,
  userRoles,
  users,
} from '@ihui/database'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error, parseOrThrow } from '../../utils/response.js'
import { createUser, revokeAllUserRefreshTokens } from '../../db/queries.js'
import { hashPassword } from '../../utils/password-crypto.js'
import { isUuidString } from '../../utils/uuid.js'
import {
  decryptPublicContact,
  encryptUserContact,
  hashUserContact,
  normalizeUserContact,
} from '../../utils/user-contact.js'

// G-624 successor(2026-10-09):本文件两处消费面(class_id / lesson_signups.id)底层列
// 都是 uuid 主键,共享 idParamSchema(z.string().min(1))在这里等于敞口 —— 非 UUID 串
// 打到 PG uuid 列 22P02 ⇒ 500。本地收紧为 z.uuid(),失败走 parseOrThrow ⇒
// AppError(400, VALIDATION_FAILED)。共享行保持原样(admin-extended/_shared.ts:10,
// 它还服务 serial 主键的在跑路由),不动共享定义。
const uuidIdParamSchema = z.object({ id: z.uuid({ error: '无效的 ID' }) })

/** P0-3 修复:edu_announcements 批量更新 schema。 */
const updateAnnouncementsSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(500),
  patch: z.strictObject({
    isPublished: z.boolean().optional(),
    isTop: z.boolean().optional(),
    sort: z.number().int().optional(),
    status: z.number().int().min(0).max(1).optional(),
  }),
})

/** P0-3 修复:certificate_templates 批量更新 schema。 */
const updateCertificateTemplatesSchema = z.object({
  ids: z.array(z.uuid()).min(1).max(500),
  patch: z.strictObject({
    status: z.number().int().min(0).max(1).optional(),
    awardingOrganization: z.string().max(500).optional(),
  }),
})

/** P0-3 修复:edu_classes_members 添加成员 schema。 */
const addClassMemberSchema = z.object({
  userId: z.uuid(),
  role: z.enum(['student', 'assistant', 'teacher']).default('student'),
})

const teacherCondition = sql`EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = ${users.id} AND r.name = 'teacher')`

const teacherListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.coerce.number().int().min(0).max(3).optional(),
})

const createTeacherSchema = z.object({
  nickname: z.string().trim().min(1, '昵称不能为空').max(64),
  phone: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().max(255).nullable().optional(),
  bio: z.string().trim().max(500).nullable().optional(),
  password: z.string().min(6, '密码至少 6 位').max(100),
  status: z.number().int().min(0).max(3).optional(),
})

const updateTeacherSchema = z
  .strictObject({
    nickname: z.string().trim().min(1, '昵称不能为空').max(64).optional(),
    phone: z.string().max(20).nullable().optional(),
    email: z.string().max(255).nullable().optional(),
    bio: z.string().max(500).nullable().optional(),
    status: z.number().int().min(0).max(3).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: '至少提供一个修改字段' })

const teacherResponseColumns = {
  id: users.id,
  nickname: users.nickname,
  username: users.username,
  phone: users.phone,
  email: users.email,
  bio: users.bio,
  status: users.status,
  createdAt: users.createdAt,
}

const teacherListFields = {
  ...teacherResponseColumns,
  courseCount: sql<number>`(SELECT COUNT(*)::int FROM lessons l WHERE l.lecturer_id = ${users.id})`,
  studentCount: sql<number>`(SELECT COALESCE(SUM(l.signup_count), 0)::int FROM lessons l WHERE l.lecturer_id = ${users.id})`,
  rating: sql<number>`COALESCE((SELECT ROUND(AVG(COALESCE(lr.teacher_score, lr.content_utility_score, lr.service_score)), 1)::float8 FROM lesson_rate lr JOIN lessons l ON l.id = lr.lesson_id WHERE l.lecturer_id = ${users.id} AND lr.status = 'published'), 0)`,
}

function teacherSummary(row: Record<string, unknown>) {
  const decrypted = decryptPublicContact(
    row as { phone?: string | null; email?: string | null },
  ) as Record<string, unknown>
  return {
    ...decrypted,
    courseCount: Number(row.courseCount ?? 0),
    studentCount: Number(row.studentCount ?? 0),
    rating: Number(row.rating ?? 0),
  }
}

export const eduRoutes: FastifyPluginAsync = async (server) => {
  server.put(
    '/admin/messages/announcements',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const body = parseOrThrow(updateAnnouncementsSchema, request.body)
      const updated = await db
        .update(eduAnnouncements)
        .set({ ...body.patch, updatedAt: new Date() })
        .where(inArray(eduAnnouncements.id, body.ids))
        .returning({ id: eduAnnouncements.id })
      if (updated.length === 0) {
        return reply.status(404).send(error(404, '公告不存在'))
      }
      return reply.send(success({ updated: updated.length, ids: body.ids }))
    },
  )
  server.put(
    '/admin/certificates/templates',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const body = parseOrThrow(updateCertificateTemplatesSchema, request.body)
      const updated = await db
        .update(certificateTemplates)
        .set({ ...body.patch, updatedAt: new Date() })
        .where(inArray(certificateTemplates.id, body.ids))
        .returning({ id: certificateTemplates.id })
      if (updated.length === 0) {
        return reply.status(404).send(error(404, '证书模板不存在'))
      }
      return reply.send(success({ updated: updated.length, ids: body.ids }))
    },
  )
  server.post(
    '/admin/edu/classes/:id/members',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { id: classId } = parseOrThrow(uuidIdParamSchema, request.params)
      const body = parseOrThrow(addClassMemberSchema, request.body)
      const [targetUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, body.userId))
        .limit(1)
      if (!targetUser) {
        return reply.status(404).send(error(404, '用户不存在'))
      }
      const [existingMember] = await db
        .select({ id: eduClassesMembers.id })
        .from(eduClassesMembers)
        .where(
          and(eq(eduClassesMembers.classId, classId), eq(eduClassesMembers.userId, body.userId)),
        )
        .limit(1)
      if (existingMember) {
        return reply.status(409).send(error(409, '该用户已在班级中'))
      }
      const [row] = await db
        .insert(eduClassesMembers)
        .values({ classId, userId: body.userId, role: body.role })
        .returning()
      if (!row) {
        return reply.status(500).send(error(500, '添加成员失败'))
      }
      return reply.status(201).send(success({ created: true, id: row.id }))
    },
  )
  server.delete(
    '/admin/edu/classes/:classId/members/:id',
    { preHandler: requireAdmin },
    async (request, reply) => {
      const { classId, id: memberId } = parseOrThrow(
        z.object({ classId: z.uuid(), id: z.uuid() }),
        request.params,
      )
      const [row] = await db
        .delete(eduClassesMembers)
        .where(and(eq(eduClassesMembers.classId, classId), eq(eduClassesMembers.id, memberId)))
        .returning({ id: eduClassesMembers.id })
      if (!row) {
        return reply.status(404).send(error(404, '成员不存在'))
      }
      return reply.send(success({ deleted: Boolean(row), id: row.id }))
    },
  )
  server.get('/admin/edu/teachers', { preHandler: requireAdmin }, async (request, reply) => {
    const query = parseOrThrow(teacherListQuerySchema, request.query)
    const conds = [teacherCondition]
    if (query.status !== undefined) conds.push(eq(users.status, query.status))
    if (query.search) {
      const pattern = `%${query.search}%`
      const searchConds = [
        ilike(users.nickname, pattern),
        ilike(users.username, pattern),
        ilike(users.bio, pattern),
      ]
      const phoneNorm = normalizeUserContact('phone', query.search)
      if (phoneNorm) searchConds.push(eq(users.phoneLookup, hashUserContact('phone', phoneNorm)))
      const emailNorm = normalizeUserContact('email', query.search)
      if (emailNorm) searchConds.push(eq(users.emailLookup, hashUserContact('email', emailNorm)))
      conds.push(or(...searchConds)!)
    }
    const where = and(...conds)
    const [countRow] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(users)
      .where(where)
    const rows = await db
      .select(teacherListFields)
      .from(users)
      .where(where)
      .orderBy(desc(users.createdAt))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
    return reply.send(
      success({
        list: rows.map((row) => teacherSummary(row as Record<string, unknown>)),
        total: Number(countRow?.total ?? 0),
      }),
    )
  })

  server.get('/admin/edu/teachers/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = parseOrThrow(uuidIdParamSchema, request.params)
    if (!isUuidString(id)) return reply.status(400).send(error(400, '无效的讲师 ID'))
    const [row] = await db
      .select(teacherListFields)
      .from(users)
      .where(and(eq(users.id, id), teacherCondition))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '讲师不存在'))
    const courses = await db
      .select({
        id: lessons.id,
        title: lessons.title,
        signupCount: lessons.signupCount,
        rating: sql<number>`COALESCE((SELECT ROUND(AVG(COALESCE(lr.teacher_score, lr.content_utility_score, lr.service_score)), 1)::float8 FROM lesson_rate lr WHERE lr.lesson_id = ${lessons.id} AND lr.status = 'published'), 0)`,
      })
      .from(lessons)
      .where(eq(lessons.lecturerId, id))
      .orderBy(desc(lessons.createdAt))
      .limit(100)
    return reply.send(
      success({
        ...teacherSummary(row as Record<string, unknown>),
        courses: courses.map((c) => ({ ...c, rating: Number(c.rating ?? 0) })),
      }),
    )
  })

  server.post('/admin/edu/teachers', { preHandler: requireAdmin }, async (request, reply) => {
    const body = parseOrThrow(createTeacherSchema, request.body)
    const phone = body.phone?.trim() || null
    const email = body.email?.trim() || null
    if (!phone && !email) {
      return reply.status(400).send(error(400, '手机号与邮箱至少填写一个'))
    }
    const phoneNorm = phone ? normalizeUserContact('phone', phone) : ''
    if (phone && !phoneNorm) return reply.status(400).send(error(400, '手机号格式不正确'))
    const emailNorm = email ? normalizeUserContact('email', email) : ''
    if (email && !emailNorm) return reply.status(400).send(error(400, '邮箱格式不正确'))
    if (phoneNorm) {
      const [dup] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.phoneLookup, hashUserContact('phone', phoneNorm)))
        .limit(1)
      if (dup) return reply.status(409).send(error(409, '手机号已被占用'))
    }
    if (emailNorm) {
      const [dup] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.emailLookup, hashUserContact('email', emailNorm)))
        .limit(1)
      if (dup) return reply.status(409).send(error(409, '邮箱已被占用'))
    }
    const [teacherRole] = await db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.name, 'teacher'))
      .limit(1)
    if (!teacherRole) {
      return reply.status(500).send(error(500, '未找到讲师角色，请先初始化角色权限'))
    }
    const passwordHash = await hashPassword(body.password)
    const created = await createUser({
      nickname: body.nickname,
      phone: phone ?? undefined,
      email: email ?? undefined,
      passwordHash,
      status: body.status ?? 1,
    })
    if (body.bio !== undefined) {
      await db
        .update(users)
        .set({ bio: body.bio?.trim() || null, updatedAt: new Date() })
        .where(eq(users.id, created.id))
    }
    await db.insert(userRoles).values({ userId: created.id, roleId: teacherRole.id })
    const [row] = await db
      .select(teacherListFields)
      .from(users)
      .where(eq(users.id, created.id))
      .limit(1)
    if (!row) return reply.status(500).send(error(500, '创建讲师失败'))
    return reply.status(201).send(success(teacherSummary(row as Record<string, unknown>)))
  })

  server.put('/admin/edu/teachers/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = parseOrThrow(uuidIdParamSchema, request.params)
    if (!isUuidString(id)) return reply.status(400).send(error(400, '无效的讲师 ID'))
    const body = parseOrThrow(updateTeacherSchema, request.body)
    const [existing] = await db
      .select({ phone: users.phone, email: users.email })
      .from(users)
      .where(and(eq(users.id, id), teacherCondition))
      .limit(1)
    if (!existing) return reply.status(404).send(error(404, '讲师不存在'))
    const sets: Record<string, unknown> = { updatedAt: new Date() }
    if (body.nickname !== undefined) sets.nickname = body.nickname
    if (body.bio !== undefined) sets.bio = body.bio?.trim() || null
    if (body.status !== undefined) sets.status = body.status
    let finalPhoneEmpty = existing.phone === null || existing.phone === ''
    let finalEmailEmpty = existing.email === null || existing.email === ''
    if (body.phone !== undefined) {
      if (body.phone === null || body.phone.trim() === '') {
        sets.phone = null
        sets.phoneLookup = null
        finalPhoneEmpty = true
      } else {
        const norm = normalizeUserContact('phone', body.phone)
        if (!norm) return reply.status(400).send(error(400, '手机号格式不正确'))
        const lookup = hashUserContact('phone', norm)
        const [dup] = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.phoneLookup, lookup), ne(users.id, id)))
          .limit(1)
        if (dup) return reply.status(409).send(error(409, '手机号已被占用'))
        sets.phone = encryptUserContact(body.phone) ?? null
        sets.phoneLookup = lookup
        finalPhoneEmpty = false
      }
    }
    if (body.email !== undefined) {
      if (body.email === null || body.email.trim() === '') {
        sets.email = null
        sets.emailLookup = null
        finalEmailEmpty = true
      } else {
        const norm = normalizeUserContact('email', body.email)
        if (!norm) return reply.status(400).send(error(400, '邮箱格式不正确'))
        const lookup = hashUserContact('email', norm)
        const [dup] = await db
          .select({ id: users.id })
          .from(users)
          .where(and(eq(users.emailLookup, lookup), ne(users.id, id)))
          .limit(1)
        if (dup) return reply.status(409).send(error(409, '邮箱已被占用'))
        sets.email = encryptUserContact(body.email) ?? null
        sets.emailLookup = lookup
        finalEmailEmpty = false
      }
    }
    if (finalPhoneEmpty && finalEmailEmpty) {
      return reply.status(400).send(error(400, '手机号与邮箱至少保留一个'))
    }
    const [updated] = await db
      .update(users)
      .set(sets)
      .where(eq(users.id, id))
      .returning({ id: users.id })
    if (!updated) return reply.status(404).send(error(404, '讲师不存在'))
    const [row] = await db
      .select(teacherListFields)
      .from(users)
      .where(eq(users.id, id))
      .limit(1)
    if (!row) return reply.status(404).send(error(404, '讲师不存在'))
    if (typeof body.status === 'number' && body.status !== 1) {
      await revokeAllUserRefreshTokens(id)
    }
    return reply.send(success(teacherSummary(row as Record<string, unknown>)))
  })

  server.delete('/admin/edu/teachers/:id', { preHandler: requireAdmin }, async (request, reply) => {
    const { id } = parseOrThrow(uuidIdParamSchema, request.params)
    if (!isUuidString(id)) return reply.status(400).send(error(400, '无效的讲师 ID'))
    const [teacherRole] = await db
      .select({ id: roles.id })
      .from(roles)
      .where(eq(roles.name, 'teacher'))
      .limit(1)
    if (!teacherRole) return reply.status(404).send(error(404, '讲师角色不存在'))
    const [removed] = await db
      .delete(userRoles)
      .where(and(eq(userRoles.userId, id), eq(userRoles.roleId, teacherRole.id)))
      .returning({ id: userRoles.id })
    if (!removed) return reply.status(404).send(error(404, '讲师不存在'))
    return reply.send(success({ removed: true, id }))
  })

  server.post(
    '/admin/learn/signup-batchlesson/:id/retry',
    { preHandler: requireAdmin },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = parseOrThrow(uuidIdParamSchema, request.params)
      const [row] = await db
        .update(lessonSignUps)
        .set({ status: 1 })
        .where(eq(lessonSignUps.id, id))
        .returning()
      if (!row) return reply.status(404).send(error(404, '报名记录不存在'))
      return reply.send(success(row))
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
