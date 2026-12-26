import { requireRouteAuth as requireAuth } from '../plugins/require-route-auth.js'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { projectMembers, projects } from '@ihui/database'
import {
  OFFICE_COLLAB_SCOPES,
  officeCollabEvent,
  officeCollabStateEvent,
  type OfficeCollabScope,
} from '@ihui/types'
import { findFileById } from '../db/workspace-queries.js'
import { canAccessFile } from '../db/file-queries.js'
import { success, error } from '../utils/response.js'
import {
  OFFICE_COLLAB_MAX_RAW_LENGTH,
  OfficeCollabInvalidOpError,
  OfficeCollabRoomFullError,
  officeCollabHub,
} from '../services/office-collab-hub.js'

const idParam = z.object({ id: z.string().uuid() })

const heartbeatBody = z.object({
  peerId: z.string().trim().min(1).max(80),
  name: z.string().trim().max(40).optional(),
  sheetName: z.string().trim().max(120).nullable().optional(),
  ref: z.string().trim().max(16).nullable().optional(),
})

const opBody = z.object({
  peerId: z.string().trim().min(1).max(80),
  name: z.string().trim().max(40).optional(),
  sheetName: z.string().trim().min(1).max(120),
  // 大小写归一与 A1 地址校验由房间层统一负责(单源),路由层只做长度兜底。
  ref: z.string().trim().min(1).max(16),
  raw: z.string().max(OFFICE_COLLAB_MAX_RAW_LENGTH),
})

const stateBody = z.object({
  peerId: z.string().trim().min(1).max(80),
  name: z.string().trim().max(40).optional(),
  scope: z.enum(OFFICE_COLLAB_SCOPES),
  fields: z.record(z.string(), z.unknown()),
})

const leaveBody = z.object({ peerId: z.string().trim().min(1).max(80) })

async function projectMemberIds(projectId: string, uploadedBy?: string | null): Promise<string[]> {
  const [members, owner] = await Promise.all([
    db
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId)),
    db.select({ userId: projects.userId }).from(projects).where(eq(projects.id, projectId)),
  ])
  const ids = new Set<string>()
  for (const row of members) ids.add(row.userId)
  for (const row of owner) ids.add(row.userId)
  if (uploadedBy) ids.add(uploadedBy)
  return Array.from(ids)
}

/**
 * 工作区办公文件实时协同路由(2026-12-25 立)。
 *
 * 鉴权:复用工作区文件 `canAccessFile`(属主/项目成员),不新建分享令牌体系。
 * 收信人:文件所属项目的成员与项目属主;广播只在此次操作成功落房间后发出。
 */
export const workspaceCollabRoutes: FastifyPluginAsync = async (server) => {
  async function authorize(
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<{
    fileId: string
    projectId: string
    userId: string
    uploadedBy: string | null
  } | null> {
    await requireAuth(request, reply)
    if (!request.userId) return null
    const parsed = idParam.safeParse(request.params)
    if (!parsed.success) {
      reply.status(400).send(error(400, '文件 ID 不合法'))
      return null
    }
    const file = await findFileById(parsed.data.id)
    if (!file) {
      reply.status(404).send(error(404, '文件不存在'))
      return null
    }
    if (!(await canAccessFile(request.userId, file))) {
      reply.status(403).send(error(403, '无权访问该文件'))
      return null
    }
    return {
      fileId: file.id,
      projectId: file.projectId,
      userId: request.userId,
      uploadedBy: file.uploadedBy ?? null,
    }
  }

  server.post('/files/:id/collab/heartbeat', async (request, reply) => {
    const auth = await authorize(request, reply)
    if (!auth) return
    const parsed = heartbeatBody.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '协作者信息不合法'))
    try {
      const snapshot = officeCollabHub.heartbeat(auth.fileId, parsed.data)
      return reply.send(success(snapshot))
    } catch (err) {
      if (err instanceof OfficeCollabRoomFullError) {
        return reply.status(429).send(error(429, err.message))
      }
      if (err instanceof OfficeCollabInvalidOpError) {
        return reply.status(400).send(error(400, err.message))
      }
      throw err
    }
  })

  server.post('/files/:id/collab/op', async (request, reply) => {
    const auth = await authorize(request, reply)
    if (!auth) return
    const parsed = opBody.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '单元格操作不合法'))
    let applied: { seq: number; sheetName: string; ref: string; raw: string }
    try {
      applied = officeCollabHub.applyOp(auth.fileId, parsed.data)
    } catch (err) {
      if (err instanceof OfficeCollabRoomFullError) {
        return reply.status(429).send(error(429, err.message))
      }
      if (err instanceof OfficeCollabInvalidOpError) {
        return reply.status(400).send(error(400, err.message))
      }
      throw err
    }
    try {
      const evt = officeCollabEvent({
        fileId: auth.fileId,
        peerId: parsed.data.peerId,
        sheetName: applied.sheetName,
        ref: applied.ref,
        raw: applied.raw,
        seq: applied.seq,
      })
      const recipients = await projectMemberIds(auth.projectId, auth.uploadedBy)
      for (const userId of recipients) {
        try {
          server.broadcastToUser(userId, evt.event, evt.data)
        } catch (err) {
          request.log.warn({ err, fileId: auth.fileId }, 'office collab broadcast failed')
        }
      }
    } catch (err) {
      // 广播失败不回滚已落房间的操作:同房间后续心跳快照仍能补齐。
      request.log.warn({ err, fileId: auth.fileId }, 'office collab fan-out failed')
    }
    return reply.send(success(applied))
  })

  server.post(
    '/files/:id/collab/state',
    { bodyLimit: 16 * 1024 * 1024 },
    async (request, reply) => {
      const auth = await authorize(request, reply)
      if (!auth) return
      const parsed = stateBody.safeParse(request.body ?? {})
      if (!parsed.success) return reply.status(400).send(error(400, '文档状态补丁不合法'))
      let applied: { seq: number; scope: OfficeCollabScope; fields: Record<string, unknown> }
      try {
        applied = officeCollabHub.applyState(auth.fileId, parsed.data)
      } catch (err) {
        if (err instanceof OfficeCollabRoomFullError) {
          return reply.status(429).send(error(429, err.message))
        }
        if (err instanceof OfficeCollabInvalidOpError) {
          return reply.status(400).send(error(400, err.message))
        }
        throw err
      }
      try {
        const evt = officeCollabStateEvent({
          fileId: auth.fileId,
          scope: applied.scope,
          peerId: parsed.data.peerId,
          fields: applied.fields,
          seq: applied.seq,
        })
        const recipients = await projectMemberIds(auth.projectId, auth.uploadedBy)
        for (const userId of recipients) {
          try {
            server.broadcastToUser(userId, evt.event, evt.data)
          } catch (err) {
            request.log.warn({ err, fileId: auth.fileId }, 'office collab state broadcast failed')
          }
        }
      } catch (err) {
        request.log.warn({ err, fileId: auth.fileId }, 'office collab state fan-out failed')
      }
      return reply.send(success(applied))
    },
  )

  server.post('/files/:id/collab/leave', async (request, reply) => {
    const auth = await authorize(request, reply)
    if (!auth) return
    const parsed = leaveBody.safeParse(request.body ?? {})
    if (!parsed.success) return reply.status(400).send(error(400, '协作者标识不合法'))
    officeCollabHub.leave(auth.fileId, parsed.data.peerId)
    return reply.send(success({ ok: true }))
  })

  // 健康探针/排障:读取当前房间快照(只给有文件权限的登录用户)。
  server.get('/files/:id/collab', async (request, reply) => {
    const auth = await authorize(request, reply)
    if (!auth) return
    return reply.send(success(officeCollabHub.peek(auth.fileId)))
  })
}
