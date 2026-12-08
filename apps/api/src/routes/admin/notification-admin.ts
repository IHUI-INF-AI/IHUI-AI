// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/notifications/logs 路由:admin 全量视角通知日志查询。
 * 与 /api/notifications/logs 区别:不强制按当前用户过滤,支持 userId 筛选。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { sql, type SQL } from 'drizzle-orm'
import { db } from '../../db/index.js'
import { success, error, emptyToUndefined } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { detectPushProvider } from '../../services/push-provider.js'

const listLogsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: z.transform(emptyToUndefined).pipe(z.string().max(32).optional()),
  channel: z.transform(emptyToUndefined).pipe(z.string().max(32).optional()),
  status: z.transform(emptyToUndefined).pipe(z.string().max(20).optional()),
  startDate: z.transform(emptyToUndefined).pipe(z.string().optional()),
  endDate: z.transform(emptyToUndefined).pipe(z.string().optional()),
  userId: z.transform(emptyToUndefined).pipe(z.string().max(64).optional()),
})

const notificationAdminRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/notifications/push-stats', async (request, reply) => {
    try {
      const summaryRows = await db.execute(sql`
        SELECT
          count(*) FILTER (WHERE push_delivered_at >= NOW() - INTERVAL '24 hours')::int AS delivered_24h,
          count(*) FILTER (
            WHERE push_sent_at >= NOW() - INTERVAL '24 hours'
              AND push_delivered_at IS NULL
          )::int AS suppressed_24h,
          count(*) FILTER (
            WHERE push_sent_at IS NULL
              AND push_next_retry_at IS NOT NULL
              AND push_next_retry_at <= NOW()
          )::int AS pending_retry,
          count(*) FILTER (
            WHERE push_sent_at IS NULL
              AND push_error IS NOT NULL
          )::int AS failed_open,
          count(*) FILTER (
            WHERE push_error LIKE 'retry_exhausted:%'
              AND push_sent_at >= NOW() - INTERVAL '24 hours'
          )::int AS exhausted_24h,
          coalesce(round(avg(push_attempts) FILTER (WHERE push_attempts > 0), 2), 0)::float AS avg_attempts
        FROM notifications
        WHERE created_at >= NOW() - INTERVAL '7 days'
      `)
      const reasonRows = await db.execute(sql`
        SELECT
          CASE
            WHEN push_error LIKE 'retry_exhausted:%' THEN 'retry_exhausted'
            WHEN push_error IS NULL THEN 'unknown'
            ELSE left(push_error, 120)
          END AS reason,
          count(*)::int AS count
        FROM notifications
        WHERE created_at >= NOW() - INTERVAL '24 hours'
          AND push_error IS NOT NULL
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 10
      `)
      const deviceRows = await db.execute(sql`
        SELECT
          coalesce(nullif(manufacturer, ''), 'unknown') AS vendor,
          platform,
          count(*)::int AS active_devices
        FROM device_tokens
        WHERE is_active = TRUE
        GROUP BY 1, 2
        ORDER BY active_devices DESC
      `)
      const env = process.env
      return reply.send(
        success({
          summary: (summaryRows[0] as Record<string, unknown> | undefined) ?? {},
          topErrors: reasonRows as Record<string, unknown>[],
          activeDevicesByVendor: deviceRows as Record<string, unknown>[],
          provider: {
            configured: detectPushProvider(),
            fcmConfigured: Boolean(env.FCM_PROJECT_ID && env.FCM_SERVICE_ACCOUNT_KEY),
            getuiConfigured: Boolean(
              env.GETUI_APP_ID && env.GETUI_APP_KEY && env.GETUI_MASTER_SECRET,
            ),
            // 国产 ROM 厂商通道凭据缺失时如实上报，不用"服务端支持"冒充"手机端可达"。
            vendorChannels: {
              huawei: Boolean(env.HUAWEI_PUSH_APP_ID && env.HUAWEI_PUSH_CLIENT_ID),
              xiaomi: Boolean(env.XIAOMI_PUSH_APP_ID && env.XIAOMI_PUSH_APP_KEY),
              oppo: Boolean(env.OPPO_PUSH_APP_ID && env.OPPO_PUSH_APP_KEY),
              vivo: Boolean(env.VIVO_PUSH_APP_ID && env.VIVO_PUSH_APP_KEY),
              unipush: Boolean(env.UNIPUSH_APP_ID && env.UNIPUSH_APP_KEY),
            },
          },
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询推送统计失败'))
    }
  })

  server.get('/notifications/logs', async (request, reply) => {
    const parsed = listLogsQuery.safeParse(request.query)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const { page, pageSize, type, channel, status, startDate, endDate, userId } = parsed.data
    const offset = (page - 1) * pageSize
    const conds: SQL[] = []
    if (userId) conds.push(sql`"user_id" = ${userId}`)
    if (type) conds.push(sql`"type" = ${type}`)
    if (channel) conds.push(sql`"channel" = ${channel}`)
    if (status) conds.push(sql`"status" = ${status}`)
    if (startDate) conds.push(sql`"created_at" >= ${startDate}::timestamp`)
    if (endDate) conds.push(sql`"created_at" <= ${`${endDate} 23:59:59`}::timestamp`)
    const where = conds.length > 0 ? sql`WHERE ${sql.join(conds, sql` AND `)}` : sql``
    try {
      const rows = await db.execute(
        sql`SELECT id, user_id, type, title, content, channel, status, error_message, created_at
            FROM notification_logs
            ${where}
            ORDER BY created_at DESC
            LIMIT ${pageSize} OFFSET ${offset}`,
      )
      const countRows = await db.execute(
        sql`SELECT count(*)::int AS count FROM notification_logs ${where}`,
      )
      const total = (countRows[0] as { count?: number } | undefined)?.count ?? 0
      return reply.send(
        success({
          list: rows as Record<string, unknown>[],
          total,
          page,
          pageSize,
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '查询通知日志失败'))
    }
  })
}

export default notificationAdminRoutes
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
