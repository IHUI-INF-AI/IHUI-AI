// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
/**
 * 插件工具管理接口（2026-12-21 立，对标 Magpie 插件 tool 钩子）。
 * GET /api/admin/relay/plugin-tools 列出已启用插件通过 tool 钩子提供的 MCP 工具与地址。
 */
import type { FastifyPluginAsync } from 'fastify'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  buildPluginToolsServerCard,
  listPluginTools,
} from '../../services/relay-plugin-tools-service.js'

const adminRelayPluginToolsRoutes: FastifyPluginAsync = async (server) => {
  server.get('/admin/relay/plugin-tools', { preHandler: requireAdmin }, async (_request, reply) => {
    try {
      const list = await listPluginTools()
      const card = buildPluginToolsServerCard(list)
      return reply.send(
        success({
          endpoint: '/mcp/magpie/tools',
          tools: list.tools,
          plugins: list.plugins,
          card,
        }),
      )
    } catch (e) {
      return reply.status(500).send(error(500, e instanceof Error ? e.message : String(e)))
    }
  })
}

export default adminRelayPluginToolsRoutes
