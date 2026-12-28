// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用广场举报审核台：管理员查看举报、驳回或强制下架。

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { and, count, desc, eq, inArray, isNull } from 'drizzle-orm'
import { z } from 'zod'
import {
  genAppJobs,
  genAppSquareMeta,
  genApps,
  tenantMembers,
  users,
  withTenant,
} from '@ihui/database'
import { db } from '../db/index.js'
import { authenticate } from '../plugins/auth.js'
import { ADMIN_ROLE_ID, resolveAdminRoleId } from '../plugins/require-permission.js'
import { error, parseOrThrow, success } from '../utils/response.js'
import { buildSchema } from '../utils/swagger.js'
import { notifyUsers } from '../services/gen-app-helpers.js'

const reportParamSchema = z.object({ reportId: z.uuid({ error: '无效的举报 ID' }) })

const listQuerySchema = z.object({
  status: z.enum(['pending', 'resolved', 'all']).default('pending'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

const resolveSchema = z.object({
  action: z.enum(['dismiss', 'takedown']),
  note: z.string().trim().max(500).optional(),
})

interface ReportPayload {
  reason?: string
  reporterId?: string
}

/**
 * 举报审核台权限：全局管理员，或当前租户的 owner/admin。
 * 全局管理员可跨租户处置；租户管理员只能看到/处置 request.tenantId 范围内的举报。
 */
async function requireReportAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  try {
    await authenticate(request)
  } catch (err) {
    const statusCode = (err as Error & { statusCode?: number }).statusCode ?? 401
    return reply.status(statusCode).send(error(statusCode, '需要登录后操作', 'AUTH_REQUIRED'))
  }

  if (resolveAdminRoleId(request, { includeInternalChannel: false }) >= ADMIN_ROLE_ID) return

  const tenantId = request.tenantId ?? null
  const userId = request.userId ?? null
  if (!tenantId || !userId) {
    return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
  }

  const member = await withTenant(db, tenantId, async (tx) => {
    const [row] = await tx
      .select({ role: tenantMembers.role })
      .from(tenantMembers)
      .where(and(eq(tenantMembers.tenantId, tenantId), eq(tenantMembers.userId, userId)))
      .limit(1)
    return row ?? null
  })

  if (member?.role === 'owner' || member?.role === 'admin') return
  return reply.status(403).send(error(403, '需要管理员或租户管理员权限', 'ADMIN_REQUIRED'))
}

export async function genAppAdminRoutes(server: FastifyInstance) {
  server.addHook('preHandler', requireReportAdmin)

  server.get(
    '/reports',
    { schema: buildSchema({ tags: ['生成式应用管理'], summary: '广场举报列表' }) },
    async (request, reply) => {
      const tenantId = request.tenantId ?? null
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const query = parseOrThrow(listQuerySchema, request.query)

      return withTenant(db, tenantId, async (tx) => {
        const where =
          query.status === 'all'
            ? and(eq(genAppJobs.tenantId, tenantId), eq(genAppJobs.type, 'square_report'))
            : and(
                eq(genAppJobs.tenantId, tenantId),
                eq(genAppJobs.type, 'square_report'),
                eq(genAppJobs.status, query.status === 'pending' ? 'pending' : 'succeeded'),
              )
        const rows = await tx
          .select({
            id: genAppJobs.id,
            appId: genAppJobs.appId,
            status: genAppJobs.status,
            payload: genAppJobs.payload,
            result: genAppJobs.result,
            createdAt: genAppJobs.createdAt,
            finishedAt: genAppJobs.finishedAt,
            appName: genApps.name,
            shortCode: genApps.shortCode,
            listed: genApps.listed,
            ownerId: genApps.ownerId,
          })
          .from(genAppJobs)
          .innerJoin(genApps, eq(genAppJobs.appId, genApps.id))
          .where(where)
          .orderBy(desc(genAppJobs.createdAt))
          .limit(query.pageSize)
          .offset((query.page - 1) * query.pageSize)

        const reporterIds = rows
          .map((row) => (row.payload as ReportPayload | null)?.reporterId)
          .filter((id): id is string => Boolean(id))
        const reporterRows =
          reporterIds.length > 0
            ? await tx
                .select({ id: users.id, nickname: users.nickname, username: users.username })
                .from(users)
                .where(inArray(users.id, reporterIds))
            : []
        const reporterMap = new Map(reporterRows.map((row) => [row.id, row]))
        const [totalRow] = await tx
          .select({ total: count() })
          .from(genAppJobs)
          .where(where)

        return success({
          items: rows.map((row) => {
            const payload = (row.payload as ReportPayload | null) ?? {}
            const reporter = payload.reporterId ? reporterMap.get(payload.reporterId) : undefined
            return {
              id: row.id,
              appId: row.appId,
              appName: row.appName,
              shortCode: row.shortCode,
              listed: row.listed,
              status: row.status,
              reason: payload.reason ?? '',
              reporterId: payload.reporterId ?? null,
              reporterName: reporter?.nickname ?? reporter?.username ?? null,
              result: row.result,
              createdAt: row.createdAt.toISOString(),
              finishedAt: row.finishedAt?.toISOString() ?? null,
            }
          }),
          total: totalRow?.total ?? 0,
        })
      })
    },
  )

  server.post(
    '/reports/:reportId/resolve',
    {
      schema: buildSchema({
        tags: ['生成式应用管理'],
        summary: '处置广场举报：驳回或强制下架',
        body: resolveSchema,
      }),
    },
    async (request, reply) => {
      const tenantId = request.tenantId ?? null
      if (!tenantId) return reply.status(401).send(error(401, '缺少租户上下文', 'TENANT_REQUIRED'))
      const { reportId } = parseOrThrow(reportParamSchema, request.params)
      const body = parseOrThrow(resolveSchema, request.body)

      return withTenant(db, tenantId, async (tx) => {
        const [job] = await tx
          .select()
          .from(genAppJobs)
          .where(
            and(
              eq(genAppJobs.id, reportId),
              eq(genAppJobs.tenantId, tenantId),
              eq(genAppJobs.type, 'square_report'),
            ),
          )
          .limit(1)
        if (!job) return reply.status(404).send(error(404, '举报不存在'))
        if (job.status !== 'pending') return reply.status(409).send(error(409, '该举报已处置'))

        const [app] = await tx
          .select({ id: genApps.id, name: genApps.name, ownerId: genApps.ownerId })
          .from(genApps)
          .where(
            and(
              eq(genApps.id, job.appId),
              eq(genApps.tenantId, tenantId),
              isNull(genApps.deletedAt),
            ),
          )
          .limit(1)
        if (!app) return reply.status(404).send(error(404, '被举报应用不存在或已删除'))

        if (body.action === 'takedown') {
          const changed = { listed: false }
          await tx
            .update(genApps)
            .set({ ...changed, updatedAt: new Date() })
            .where(and(eq(genApps.id, app.id), eq(genApps.tenantId, tenantId)))
          await tx
            .update(genAppSquareMeta)
            .set({ ...changed, updatedAt: new Date() })
            .where(eq(genAppSquareMeta.appId, app.id))
          await notifyUsers(tx, {
            tenantId,
            appId: app.id,
            userIds: [app.ownerId],
            type: 'square_takedown',
            title: `「${app.name}」已被管理员从广场下架`,
            body: body.note
              ? `处置说明：${body.note}`
              : '举报经管理员核实，应用已从广场下架；已分享链接不受影响。',
            resourceId: job.id,
          })
        }

        await tx
          .update(genAppJobs)
          .set({
            status: 'succeeded',
            result: {
              action: body.action,
              note: body.note ?? null,
              handledBy: request.userId ?? null,
              handledAt: new Date().toISOString(),
            },
            finishedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(genAppJobs.id, job.id))

        return success({
          reportId: job.id,
          action: body.action,
          listed: body.action === 'dismiss' ? true : false,
        })
      })
    },
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
