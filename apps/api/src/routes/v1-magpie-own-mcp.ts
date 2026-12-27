/**
 * GET /v1/magpie/mcp — 自有 MCP 服务清单（2026-12-23 第 298 批）。
 *
 * 对标 Magpie internal/gateway/own_mcp.go 的 OwnMCPPath：
 * 给外部应用列出网关自己在线的 MCP 服务（名称/标题/路径/工具名），不含任何凭据；
 * 鉴权沿用网关 API Key（requireApiKeyAuth），响应禁止缓存。
 */
import type { FastifyPluginAsync } from 'fastify'
import { requireApiKeyAuth } from '../plugins/api-key-auth.js'
import {
  MAGPIE_OWN_MCP_ENDPOINT,
  buildMagpieOwnMcpResponse,
  listMagpieOwnMcpServers,
} from '../services/relay-magpie-own-mcp.js'
import { filterOwnMcpServersForKey } from '../services/relay-magpie-key-mcp.js'

const v1MagpieOwnMcpRoutes: FastifyPluginAsync = async (server) => {
  server.get(
    MAGPIE_OWN_MCP_ENDPOINT,
    { preHandler: [requireApiKeyAuth] },
    async (request, reply) => {
      const servers = filterOwnMcpServersForKey(
        await listMagpieOwnMcpServers(),
        request.apiKey?.permissions,
      )
      reply.header('Cache-Control', 'no-store')
      reply.header('X-Content-Type-Options', 'nosniff')
      return reply.send(buildMagpieOwnMcpResponse(servers))
    },
  )
}

export default v1MagpieOwnMcpRoutes
