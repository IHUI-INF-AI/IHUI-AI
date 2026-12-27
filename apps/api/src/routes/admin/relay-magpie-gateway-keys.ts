// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import { MagpieAdminError } from '../../services/relay-magpie-admin-auth.js'
import {
  gatewayKeyMcpBodySchema,
  listMagpieGatewayKeys,
  listMagpieKeyMcp,
  sanitizeGatewayKeyForAdmin,
  setMagpieGatewayKeyListSetting,
  type AdminGatewayKeyView,
} from '../../services/relay-magpie-gateway-keys.js'
import {
  gatewayKeyCallerFromRequest,
  gatewayKeyMcpBodySchema,
  sanitizeGatewayKeyView,
  type GatewayKeyView,
} from '../../services/relay-magpie-gateway-key-view.js'

<<<<<<< 9ef38e5282eb2a6fb7cdb2b79a4e741ece98ecce
export { sanitizeGatewayKeyForAdmin, type AdminGatewayKeyView }
=======
export type AdminGatewayKeyView = GatewayKeyView

/** 列表脱敏兼容导出：实现统一在 `relay-magpie-gateway-key-view.ts`。 */
export const sanitizeGatewayKeyForAdmin = sanitizeGatewayKeyView

/** 入参校验兼容导出：与用户端共用同一份规则。 */
export const mcpBodySchema = gatewayKeyMcpBodySchema
>>>>>>> c25e63be62b2597f96bd882a754f3fd43c9132d5

export function adminCallerFromRequest(request: FastifyRequest) {
  return gatewayKeyCallerFromRequest(request, 'admin-web')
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
    const parsed = gatewayKeyMcpBodySchema.safeParse(request.body ?? {})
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
