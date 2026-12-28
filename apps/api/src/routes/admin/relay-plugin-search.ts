// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 插件搜索 API 管理接口（2026-12-20 立，对标 Magpie 插件 search hook 配置/试搜）。
 *
 * GET  /api/admin/relay/plugin-search-apis          列出已发现接口与配置状态（不回显 Key）
 * POST /api/admin/relay/plugin-search-apis/configure 配置 Key / SearXNG 地址 / 启停
 * POST /api/admin/relay/plugin-search-apis/remove    移除某接口配置
 * POST /api/admin/relay/plugin-search-apis/test      按 query 试搜（走同一 execute 链路）
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  configurePluginSearchApi,
  executePluginSearchApi,
  listPluginSearchApis,
  removePluginSearchApi,
} from '../../services/relay-plugin-search-service.js'

const configureSchema = z.object({
  id: z.string().min(1).max(120),
  key: z.string().max(4000).optional(),
  keys: z.array(z.string().max(4000)).max(20).optional(),
  url: z.string().max(2000).optional(),
  enabled: z.boolean().optional(),
})
const removeSchema = z.object({ id: z.string().min(1).max(120) })
const testSchema = z.object({
  id: z.string().min(1).max(120),
  query: z.string().trim().min(1).max(500),
  count: z.number().int().min(1).max(10).optional(),
})

const adminRelayPluginSearchRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/admin/relay/plugin-search-apis', async (_request, reply) => {
    return reply.send(success({ list: await listPluginSearchApis() }))
  })

  server.post('/admin/relay/plugin-search-apis/configure', async (request, reply) => {
    const parsed = configureSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const { id, ...patch } = parsed.data
      const view = await configurePluginSearchApi(id, patch)
      return reply.send(success(view))
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : String(e)))
    }
  })

  server.post('/admin/relay/plugin-search-apis/remove', async (request, reply) => {
    const parsed = removeSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    const removed = removePluginSearchApi(parsed.data.id)
    return reply.send(success({ id: parsed.data.id, removed }))
  })

  server.post('/admin/relay/plugin-search-apis/test', async (request, reply) => {
    const parsed = testSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const results = await executePluginSearchApi(parsed.data.id, {
        query: parsed.data.query,
        count: parsed.data.count,
      })
      return reply.send(success({ id: parsed.data.id, count: results.length, results }))
    } catch (e) {
      return reply.status(400).send(error(400, e instanceof Error ? e.message : String(e)))
    }
  })
}

export default adminRelayPluginSearchRoutes