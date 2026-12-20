// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * /api/admin/relay/models/models-dev* — models.dev 元数据（2026-12-20 立）。
 *
 * 1. GET  /admin/relay/models/models-dev-meta?model=xxx — 查单模型在 models.dev 的元数据
 * 2. POST /admin/relay/models/models-dev-sync            — 回填空白字段（{ dryRun?: true }）
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { success, error } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import { lookupModelsDevMeta, syncModelsDevMetadata } from '../../services/models-dev-metadata.js'

const metaQuerySchema = z.object({ model: z.string().trim().min(1).max(200) })
const syncBodySchema = z.object({ dryRun: z.boolean().optional() })

const relayModelsDevRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/admin/relay/models/models-dev-meta', async (request, reply) => {
    const q = metaQuerySchema.safeParse(request.query)
    if (!q.success)
      return reply.status(400).send(error(400, q.error.issues[0]?.message ?? '参数错误'))
    try {
      const meta = await lookupModelsDevMeta(q.data.model)
      return reply.send(success({ model: q.data.model, meta }))
    } catch (e) {
      return reply
        .status(502)
        .send(error(502, `models.dev 目录不可用: ${e instanceof Error ? e.message : String(e)}`))
    }
  })

  server.post('/admin/relay/models/models-dev-sync', async (request, reply) => {
    const b = syncBodySchema.safeParse(request.body ?? {})
    if (!b.success)
      return reply.status(400).send(error(400, b.error.issues[0]?.message ?? '参数错误'))
    try {
      const result = await syncModelsDevMetadata({ dryRun: b.data.dryRun === true })
      return reply.send(success(result))
    } catch (e) {
      return reply
        .status(502)
        .send(error(502, `models.dev 同步失败: ${e instanceof Error ? e.message : String(e)}`))
    }
  })
}

export default relayModelsDevRoutes