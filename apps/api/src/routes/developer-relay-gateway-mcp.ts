// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 网关 Key 的 MCP 白名单（用户自助版，2026-12-27 P14 批次 A1）。
 *
 * 复用 `relay-magpie-gateway-keys.ts` 的归属校验与写入逻辑，不新建 Key 存储；
 * 只按登录用户 `request.userId` 取归属，非本人或不存在统一 404。
 *
 *  - GET  /api/developer/relay/keys/:id/mcp
 *  - POST /api/developer/relay/keys/:id/mcp
 */
import type { FastifyPluginAsync } from 'fastify'
import { requireAuth } from '../plugins/require-permission.js'
import { success, error } from '../utils/response.js'
import { isUuidString } from '../utils/uuid.js'
import { MagpieAdminError, type MagpieAdminCaller } from '../services/relay-magpie-admin-auth.js'
import {
  gatewayKeyMcpBodySchema,
  getMagpieGatewayKey,
  listMagpieKeyMcp,
  sanitizeGatewayKeyForAdmin,
  setMagpieGatewayKeyListSetting,
} from '../services/relay-magpie-gateway-keys.js'

/** 用户自助端只按登录 userId 取归属，复用网关 Key 服务的对象级归属校验。 */
export function gatewayCallerFromUserId(userId: string): MagpieAdminCaller {
  return {
    keyId: 'developer-web',
    userId,
    keyName: 'developer-web',
    keyPrefix: '',
    scope: 'any',
    permissions: [],
  }
}

const developerRelayGatewayMcpRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAuth)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/developer/relay/keys/:id/mcp', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const id = String((request.params as { id?: string }).id ?? '').trim()
    if (!id || !isUuidString(id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    try {
      const key = await getMagpieGatewayKey(gatewayCallerFromUserId(userId), id)
      return reply.send(
        success({
          key: sanitizeGatewayKeyForAdmin(key),
          servers: (await listMagpieKeyMcp()).servers,
        }),
      )
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '读取 MCP 白名单失败'))
    }
  })

  server.post('/developer/relay/keys/:id/mcp', async (request, reply) => {
    const userId = request.userId
    if (!userId) return reply.status(401).send(error(401, '未登录'))
    const id = String((request.params as { id?: string }).id ?? '').trim()
    if (!id || !isUuidString(id)) return reply.status(400).send(error(400, 'id 格式不正确'))
    const parsed = gatewayKeyMcpBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const updated = await setMagpieGatewayKeyListSetting(
        gatewayCallerFromUserId(userId),
        { id, mcp: parsed.data.mcp },
        'mcp',
      )
      return reply.send(
        success({
          key: sanitizeGatewayKeyForAdmin(updated),
          servers: (await listMagpieKeyMcp()).servers,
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

export default developerRelayGatewayMcpRoutes
