// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 网关 Key 的 MCP 白名单（用户自助版，2026-12-27 P14 批次 A1）。
 *
 * 与管理端共用 `relay-magpie-gateway-keys.ts` 的归属校验与写入逻辑，不新建 Key 存储；
 * 只按登录用户 `request.userId` 取归属，非本人或不存在统一 404。
 *
 *  - GET  /api/developer/relay/magpie-gateway-keys
 *  - POST /api/developer/relay/magpie-gateway-keys/:id/mcp
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { isUuidString } from '../utils/uuid.js'
import { MagpieAdminError } from '../services/relay-magpie-admin-auth.js'
import { MagpieGatewayApiError } from '../services/relay-magpie-remote-serving.js'
import {
  buildGatewayKeyWebCaller,
  gatewayKeyMcpBodySchema,
} from '../services/relay-magpie-gateway-key-view.js'
import {
  listMagpieGatewayKeys,
  listMagpieKeyMcp,
  sanitizeGatewayKeyForAdmin,
  setMagpieGatewayKeyListSetting,
} from '../services/relay-magpie-gateway-keys.js'

function replyGatewayKeyError(reply: FastifyReply, err: unknown): FastifyReply | null {
  if (err instanceof MagpieAdminError || err instanceof MagpieGatewayApiError) {
    return reply.status(err.statusCode).send(error(err.statusCode, err.message, err.code))
  }
  return null
}

const developerRelayGatewayMcpRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/developer/relay/magpie-gateway-keys', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    try {
      const caller = buildGatewayKeyWebCaller(userId, 'developer-web')
      const [keys, servers] = await Promise.all([
        listMagpieGatewayKeys(caller),
        listMagpieKeyMcp().then((x) => x.servers),
      ])
      return reply.send(
        success({
          keys: keys.map(sanitizeGatewayKeyForAdmin),
          servers,
        }),
      )
    } catch (e) {
      const mapped = replyGatewayKeyError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '列出网关 Key 失败'))
    }
  })

  server.post('/developer/relay/magpie-gateway-keys/:id/mcp', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const id = String((request.params as { id?: string }).id ?? '').trim()
    if (!id) return reply.status(400).send(error(400, '缺少网关 Key id'))
    if (!isUuidString(id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const parsed = gatewayKeyMcpBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const updated = await setMagpieGatewayKeyListSetting(
        buildGatewayKeyWebCaller(userId, 'developer-web'),
        { id, mcp: parsed.data.mcp },
        'mcp',
      )
      const servers = (await listMagpieKeyMcp()).servers
      return reply.send(
        success({
          key: sanitizeGatewayKeyForAdmin(updated),
          servers,
        }),
      )
    } catch (e) {
      const mapped = replyGatewayKeyError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '保存 MCP 白名单失败'))
    }
  })
}

export default developerRelayGatewayMcpRoutes
