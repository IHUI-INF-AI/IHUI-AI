/**
 * Magpie 网关 Key 的 MCP 白名单（浏览器管理员版，2026-12-23 第 340 批）。
 *
 * 浏览器后台走 JWT 管理员鉴权；网关 Key 读写复用既有 `relay-magpie-gateway-keys.ts`，
 * 不新建 Key 存储。列表只返回脱敏字段，绝不返回 secret。
 *
 *  - GET  /api/admin/relay/magpie-gateway-keys        当前管理员的网关 Key + 可选 MCP 服务器
 *  - POST /api/admin/relay/magpie-gateway-keys/:id/mcp  设置单个 Key 的 MCP 白名单
 */
import type { FastifyPluginAsync, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import { MagpieAdminError, type MagpieAdminCaller } from '../../services/relay-magpie-admin-auth.js'
import {
  listMagpieGatewayKeys,
  listMagpieKeyMcp,
  setMagpieGatewayKeyListSetting,
} from '../../services/relay-magpie-gateway-keys.js'

export interface AdminGatewayKeyView {
  id: string
  name: string
  keyMasked: string
  enabled: boolean
  modelsUnrestricted: boolean
  modelCount: number
  mcp: string[]
  mcpAll: boolean
}

/** 列表脱敏：只保留后台表单需要的字段，不暴露 permissions 原文与 secret。 */
export function sanitizeGatewayKeyForAdmin(
  row: Awaited<ReturnType<typeof listMagpieGatewayKeys>>[number],
): AdminGatewayKeyView {
  const mcpRaw = row.mcp
  const mcp = Array.isArray(mcpRaw) ? mcpRaw.filter((x): x is string => typeof x === 'string') : []
  return {
    id: row.id,
    name: row.name,
    keyMasked: row.keyMasked,
    enabled: row.enabled,
    modelsUnrestricted: row.modelsUnrestricted,
    modelCount: row.models?.length ?? 0,
    mcp,
    mcpAll: mcp.length === 0,
  }
}

const mcpBodySchema = z
  .object({
    mcp: z.union([z.array(z.string()), z.string(), z.null()]),
  })
  .strict()

export function adminCallerFromRequest(request: FastifyRequest): MagpieAdminCaller {
  const userId = request.jwtPayload?.userId
  if (!userId) throw new MagpieAdminError('需要管理员登录', 401, 'admin_login_required')
  return {
    keyId: 'admin-web',
    userId,
    keyName: 'admin-web',
    keyPrefix: '',
    scope: 'any',
    permissions: ['magpie:admin:any'],
  }
}

const adminRelayMagpieGatewayKeysRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  const mcpServers = async () => (await listMagpieKeyMcp()).servers

  server.get('/relay/magpie-gateway-keys', async (request, reply) => {
    try {
      const caller = adminCallerFromRequest(request)
      const keys = await listMagpieGatewayKeys(caller)
      return reply.send(
        success({
          keys: keys.map(sanitizeGatewayKeyForAdmin),
          servers: await mcpServers(),
        }),
      )
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '列出网关 Key 失败'))
    }
  })

  server.post('/relay/magpie-gateway-keys/:id/mcp', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    if (!id) return reply.status(400).send(error(400, '缺少网关 Key id'))
    const parsed = mcpBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const caller = adminCallerFromRequest(request)
      const updated = await setMagpieGatewayKeyListSetting(
        caller,
        { id, mcp: parsed.data.mcp },
        'mcp',
      )
      return reply.send(
        success({
          key: sanitizeGatewayKeyForAdmin(updated),
          servers: await mcpServers(),
        }),
      )
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '保存 MCP 白名单失败'))
    }
  })
}

export default adminRelayMagpieGatewayKeysRoutes
