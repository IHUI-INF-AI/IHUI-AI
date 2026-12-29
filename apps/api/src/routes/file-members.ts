// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文件协作成员（成员角色）路由（2026-12-29 新增，对齐飞书高级权限的「成员角色」）。
 *
 * 基于 file_shares.shared_with + permissions：文件所有者可添加成员并指定角色
 * （viewer 只读 / editor 可编辑），列出成员与移除成员；链接型匿名分享不受影响。
 *
 * 挂载前缀：/api
 * - GET    /files/:id/members             成员列表（含用户名/昵称）
 * - POST   /files/:id/members             添加或更新成员（按用户名，角色 viewer/editor）
 * - DELETE /files/:id/members/:memberId   移除成员（memberId = 分享记录 id）
 */

import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { randomUUID } from 'node:crypto'
import { and, desc, eq, isNotNull } from 'drizzle-orm'
import { db } from '../db/index.js'
import { fileShares, users } from '@ihui/database'
import { requireRouteAuth as requireAuth } from '../plugins/require-route-auth.js'
import { findFileById } from '../db/workspace-queries.js'
import { canAccessFile } from '../db/file-queries.js'
import { success, error } from '../utils/response.js'

const ADMIN_ROLE_ID = 1

const fileIdParamSchema = z.object({ id: z.uuid('无效的文件 ID') })
const memberDeleteParamSchema = z.object({
  id: z.uuid('无效的文件 ID'),
  memberId: z.uuid('无效的成员记录 ID'),
})
const addMemberSchema = z.object({
  username: z.string().trim().min(1, '请填写用户名').max(64),
  role: z.enum(['viewer', 'editor', 'manager']).default('viewer'),
})

const roleOfPermission = (permissions: string): 'viewer' | 'editor' | 'manager' =>
  permissions === 'edit' ? 'editor' : permissions === 'manage' ? 'manager' : 'viewer'

export const fileMemberRoutes: FastifyPluginAsync = async (server) => {
  const isAdmin = (request: FastifyRequest): boolean =>
    (request.jwtPayload?.roleId ?? 0) >= ADMIN_ROLE_ID

  // 成员管理权限：管理员 / 文件上传者 / 角色为 manager（可管理成员）的协作成员
  const canManageMembers = async (
    request: FastifyRequest,
    userId: string,
    file: { id: string; uploadedBy?: string | null },
  ): Promise<boolean> => {
    if (isAdmin(request)) return true
    if (file.uploadedBy === userId) return true
    const rows = await db
      .select({ id: fileShares.id })
      .from(fileShares)
      .where(
        and(
          eq(fileShares.fileId, file.id),
          eq(fileShares.sharedWith, userId),
          eq(fileShares.permissions, 'manage'),
        ),
      )
      .limit(1)
    return rows.length > 0
  }

  // GET /files/:id/members — 成员列表
  server.get('/files/:id/members', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId
    const parsed = fileIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const file = await findFileById(parsed.data.id)
    if (!file) return reply.status(404).send(error(404, '文件不存在'))
    if (!isAdmin(request) && !(await canAccessFile(userId, file))) {
      return reply.status(403).send(error(403, '无权查看该文件成员'))
    }
    const rows = await db
      .select({
        id: fileShares.id,
        userId: fileShares.sharedWith,
        permissions: fileShares.permissions,
        createdAt: fileShares.createdAt,
        username: users.username,
        nickname: users.nickname,
      })
      .from(fileShares)
      .leftJoin(users, eq(users.id, fileShares.sharedWith))
      .where(and(eq(fileShares.fileId, file.id), isNotNull(fileShares.sharedWith)))
      .orderBy(desc(fileShares.createdAt))
    return reply.send(
      success({
        members: rows.map((row) => ({
          id: row.id,
          userId: row.userId,
          username: row.username ?? '',
          nickname: row.nickname ?? '',
          role: roleOfPermission(row.permissions),
          createdAt: row.createdAt,
        })),
      }),
    )
  })

  // POST /files/:id/members — 添加成员或更新角色
  server.post('/files/:id/members', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId
    const parsed = fileIdParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const bodyParsed = addMemberSchema.safeParse(request.body)
    if (!bodyParsed.success) {
      return reply
        .status(400)
        .send(error(400, bodyParsed.error.issues[0]?.message ?? '参数错误'))
    }
    const file = await findFileById(parsed.data.id)
    if (!file) return reply.status(404).send(error(404, '文件不存在'))
    if (!(await canManageMembers(request, userId, file))) {
      return reply.status(403).send(error(403, '无权管理该文件成员'))
    }
    const targetRows = await db
      .select({ id: users.id, username: users.username })
      .from(users)
      .where(eq(users.username, bodyParsed.data.username))
      .limit(1)
    const target = targetRows[0]
    if (!target) return reply.status(404).send(error(404, '用户不存在'))
    if (target.id === userId) {
      return reply.status(400).send(error(400, '不能把自己添加为协作成员'))
    }
    const permission =
      bodyParsed.data.role === 'manager'
        ? 'manage'
        : bodyParsed.data.role === 'editor'
          ? 'edit'
          : 'view'
    const existingRows = await db
      .select()
      .from(fileShares)
      .where(and(eq(fileShares.fileId, file.id), eq(fileShares.sharedWith, target.id)))
      .limit(1)
    const existing = existingRows[0]
    if (existing) {
      if (existing.permissions !== permission) {
        await db
          .update(fileShares)
          .set({ permissions: permission })
          .where(eq(fileShares.id, existing.id))
      }
      return reply.send(
        success({
          member: {
            id: existing.id,
            userId: target.id,
            username: target.username,
            role: roleOfPermission(permission),
            createdAt: existing.createdAt,
          },
        }),
      )
    }
    const inserted = await db
      .insert(fileShares)
      .values({
        fileId: file.id,
        sharedBy: userId,
        sharedWith: target.id,
        shareToken: randomUUID(),
        permissions: permission,
      })
      .returning()
    const row = inserted[0]
    if (!row) return reply.status(500).send(error(500, '添加成员失败'))
    return reply.status(201).send(
      success({
        member: {
          id: row.id,
          userId: target.id,
          username: target.username,
          role: roleOfPermission(row.permissions),
          createdAt: row.createdAt,
        },
      }),
    )
  })

  // DELETE /files/:id/members/:memberId — 移除成员（仅分享创建者）
  server.delete('/files/:id/members/:memberId', async (request, reply) => {
    await requireAuth(request, reply)
    if (!request.userId) return
    const userId = request.userId
    const parsed = memberDeleteParamSchema.safeParse(request.params)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const targetRows = await db
      .select({ id: fileShares.id, sharedWith: fileShares.sharedWith })
      .from(fileShares)
      .where(
        and(eq(fileShares.id, parsed.data.memberId), eq(fileShares.fileId, parsed.data.id)),
      )
      .limit(1)
    const targetShare = targetRows[0]
    if (!targetShare || !targetShare.sharedWith) {
      return reply.status(404).send(error(404, '成员不存在或无权移除'))
    }
    const file = await findFileById(parsed.data.id)
    if (!file) return reply.status(404).send(error(404, '文件不存在'))
    if (!(await canManageMembers(request, userId, file))) {
      return reply.status(403).send(error(403, '无权管理该文件成员'))
    }
    if (targetShare.sharedWith === userId) {
      return reply.status(400).send(error(400, '不能移除自己'))
    }
    const rows = await db
      .delete(fileShares)
      .where(
        and(eq(fileShares.id, parsed.data.memberId), eq(fileShares.fileId, parsed.data.id)),
      )
      .returning({ id: fileShares.id })
    if (rows.length === 0) {
      return reply.status(404).send(error(404, '成员不存在或无权移除'))
    }
    return reply.send(success({ deleted: true }))
  })
}