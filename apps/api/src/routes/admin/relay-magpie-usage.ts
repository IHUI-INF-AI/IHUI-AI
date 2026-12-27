// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Magpie 用量账本管理接口（Web 管理端，2026-12-22 第 242 批）。
 *
 * 复用 `relay-magpie-usage.ts` 同一套账本实现，仅把登录管理员视为完整权限调用者：
 * - GET /api/admin/relay/magpie/usage          用量汇总（period）
 * - GET /api/admin/relay/magpie/usage/requests 请求明细（筛选 + offset/limit/cursor）
 * 返回脱敏行与逐次尝试记录，不含 prompt/response 原文。
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import {
  MagpieGatewayApiError,
  type MagpieGatewayCaller,
} from '../../services/relay-magpie-remote-serving.js'
import {
  buildAdminUsageCaller,
  getMagpieUsageRequestsForCaller,
  getMagpieUsageSummaryForCaller,
  type UsageRequestQuery,
} from '../../services/relay-magpie-usage.js'

const QUERY_KEYS = [
  'period',
  'day',
  'agent',
  'provider',
  'model',
  'account',
  'callerKey',
  'purpose',
  'failed',
  'retried',
  'q',
  'via',
  'computer',
  'limit',
  'offset',
  'cursor',
] as const

function queryOf(raw: unknown): UsageRequestQuery {
  const q = (raw ?? {}) as Record<string, unknown>
  const out: Record<string, string> = {}
  for (const key of QUERY_KEYS) {
    const v = q[key]
    if (typeof v === 'string' && v.trim()) out[key] = v.trim()
  }
  return out as UsageRequestQuery
}

function adminCallerOf(userId: string | null | undefined): MagpieGatewayCaller | null {
  const uid = String(userId ?? '').trim()
  return uid ? buildAdminUsageCaller(uid) : null
}

function sendMagicError(reply: FastifyReply, err: unknown): FastifyReply | null {
  if (err instanceof MagpieGatewayApiError) {
    return reply.status(err.statusCode).send(error(err.statusCode, err.message, err.code))
  }
  return null
}

const adminRelayMagpieUsageRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/relay/magpie/usage', async (request, reply) => {
    const caller = adminCallerOf(request.userId)
    if (!caller) return reply.status(401).send(error(401, '未登录'))
    const q = queryOf(request.query)
    try {
      const summary = await getMagpieUsageSummaryForCaller(caller, {
        period: q.period,
        fullAccess: true,
      })
      return reply.send(success(summary))
    } catch (err) {
      const mapped = sendMagicError(reply, err)
      if (mapped) return mapped
      request.log.error(err)
      return reply.status(500).send(error(500, '读取用量汇总失败'))
    }
  })

  server.get('/relay/magpie/usage/requests', async (request, reply) => {
    const caller = adminCallerOf(request.userId)
    if (!caller) return reply.status(401).send(error(401, '未登录'))
    try {
      const page = await getMagpieUsageRequestsForCaller(
        caller,
        queryOf(request.query),
        Date.now(),
        {
          fullAccess: true,
        },
      )
      return reply.send(success(page))
    } catch (err) {
      const mapped = sendMagicError(reply, err)
      if (mapped) return mapped
      request.log.error(err)
      return reply.status(500).send(error(500, '读取请求账本失败'))
    }
  })
}

export default adminRelayMagpieUsageRoutes
