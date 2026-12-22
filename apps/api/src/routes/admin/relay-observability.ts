// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * /api/admin/relay/observability：网关 OTLP 导出设置（保存即生效，无需重启）。
 */
import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { error, success } from '../../utils/response.js'
import { requireAdmin } from '../../plugins/require-permission.js'
import {
  getRelayOtelStatus,
  resolveOtelSettings,
  saveLangfuseOtelPreset,
  saveOtelSettings,
  testRelayOtelExport,
} from '../../services/relay-otel-export-service.js'

const settingsPatchSchema = z
  .object({
    enabled: z.boolean().optional(),
    endpoint: z.string().trim().max(500).optional(),
    headers: z.string().max(4000).optional(),
    metrics: z.boolean().optional(),
    sessions: z.boolean().optional(),
    bodies: z.boolean().optional(),
    bodiesWhole: z.boolean().optional(),
  })
  .strict()

const langfusePresetSchema = z
  .object({
    host: z.string().trim().min(1).max(500),
    publicKey: z.string().trim().min(1).max(300),
    secretKey: z.string().trim().min(1).max(300),
  })
  .strict()

const relayObservabilityRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)

  server.get('/relay/observability', async (_request, reply) => {
    return reply.send(success(getRelayOtelStatus()))
  })

  server.put('/relay/observability', async (request, reply) => {
    const parsed = settingsPatchSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const merged = { ...resolveOtelSettings(), ...parsed.data }
      saveOtelSettings(merged)
      return reply.send(success(getRelayOtelStatus()))
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return reply.status(400).send(error(400, message))
    }
  })

  server.post('/relay/observability/langfuse-preset', async (request, reply) => {
    const parsed = langfusePresetSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      saveLangfuseOtelPreset(parsed.data)
      return reply.send(success(getRelayOtelStatus()))
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return reply.status(400).send(error(400, message))
    }
  })

  server.post('/relay/observability/test', async (request, reply) => {
    const parsed = settingsPatchSchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const merged = { ...resolveOtelSettings(), ...parsed.data }
      const result = await testRelayOtelExport(merged)
      return reply.send(success(result))
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e)
      return reply.status(400).send(error(400, message))
    }
  })
}

export default relayObservabilityRoutes
