// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { eq, and, desc, sql, count } from 'drizzle-orm'
import { dbRead } from '../db/index.js'
import { monitorAlerts } from '@ihui/database'
import { requireAdmin } from '../plugins/require-permission.js'
import { success, error, emptyToUndefined } from '../utils/response.js'

const errorsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  // 参数名与库列真名一致(severity)。旧名 level 是前端自造的词(库里没有 level 列),
  // 前后端各叫各的 ⇒ 筛选器看着在、请求打过去后端不认。2026-10-31 统一成 severity。
  severity: z.transform(emptyToUndefined).pipe(z.string().max(20).optional()),
  status: z.transform(emptyToUndefined).pipe(z.string().max(20).optional()),
})

export const adminErrorDashboardRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  // GET /error-dashboard/stats — 错误统计
  server.get('/error-dashboard/stats', async (_request, reply) => {
    const [totalRow] = await dbRead.select({ total: count() }).from(monitorAlerts)

    const [todayRow] = await dbRead
      .select({ total: count() })
      .from(monitorAlerts)
      .where(sql`${monitorAlerts.createdAt} > now() - interval '1 day'`)

    const [criticalRow] = await dbRead
      .select({ total: count() })
      .from(monitorAlerts)
      .where(eq(monitorAlerts.severity, 'critical'))

    const [resolvedRow] = await dbRead
      .select({ total: count() })
      .from(monitorAlerts)
      .where(eq(monitorAlerts.status, 'resolved'))

    return reply.send(
      success({
        total: totalRow?.total ?? 0,
        today: todayRow?.total ?? 0,
        critical: criticalRow?.total ?? 0,
        resolved: resolvedRow?.total ?? 0,
      }),
    )
  })

  // GET /error-dashboard/errors — 错误列表（支持 severity/status 筛选）
  server.get('/error-dashboard/errors', async (request, reply) => {
    const parsed = errorsQuerySchema.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, severity, status } = parsed.data
    const offset = (page - 1) * pageSize
    const conditions = []
    if (severity) conditions.push(eq(monitorAlerts.severity, severity))
    if (status) conditions.push(eq(monitorAlerts.status, status))

    const where = conditions.length > 0 ? and(...conditions) : undefined
    const list = await dbRead
      .select()
      .from(monitorAlerts)
      .where(where)
      .orderBy(desc(monitorAlerts.firedAt))
      .limit(pageSize)
      .offset(offset)

    // 前端要渲染页码，必须知道总数；旧响应只回 list/page/pageSize，页面只能停在第 1 页。
    const totalQuery = dbRead.select({ total: count() }).from(monitorAlerts)
    const [totalRow] = where ? await totalQuery.where(where) : await totalQuery

    return reply.send(success({ list, total: totalRow?.total ?? 0, page, pageSize }))
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
