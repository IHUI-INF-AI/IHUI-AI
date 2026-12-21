// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​​‌‍‍​‌​​‌​​‌‍‍‌‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌​​‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍‌​‌‌​‌‌‌‍‍‌​‌‌​‌‌‌‍‌‍​‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​​‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌‌​‌‌‌‌​‍‍​‌​​‌‌‌​‍‍​‌​​‌‌‌​‍‍‌​‌‌​​‌‍‍​‌​​‌‌‌​‍‍​​‌‌‌​​‌​‍‍‌​​‌​‌​‍‌‍​‌‌​‌‌​‍‌⁠
/**
 * Remote magpie 管理接口（2026-12-21，第 170 批）。
 *
 *  - GET  /api/admin/relay/magpie-remote           已连接的远程 Magpie 列表
 *  - POST /api/admin/relay/magpie-remote/connect   探测远端 /v1/models 并保存为 Provider
 *  - POST /api/admin/relay/magpie-remote/:id/refresh 重新拉取远端模型列表（保留已有启停设置）
 *  - POST /api/admin/relay/magpie-remote/:id/rediscover 远端 IP 变更后扫描局域网找回并保存新地址
 */
import type { FastifyPluginAsync, FastifyReply } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../../plugins/require-permission.js'
import { success, error } from '../../utils/response.js'
import { MagpieAdminError } from '../../services/relay-magpie-admin-auth.js'
import {
  connectRemoteMagpie,
  getRemoteMagpieConnection,
  listMagpieProviders,
  rediscoverRemoteMagpieProvider,
  refreshRemoteMagpieModels,
} from '../../services/relay-magpie-admin-providers.js'
import {
  RemoteMagpieError,
  fetchRemoteMagpieQuotas,
  refreshRemoteMagpieQuotas,
} from '../../services/relay-magpie-remote.js'

const connectBodySchema = z.object({
  url: z.string().trim().min(1, '缺少远程 Magpie 地址').max(500, '地址过长'),
  key: z.string().trim().min(1, '缺少网关 Key').max(4096, 'Key 过长'),
  id: z.string().trim().max(128).optional(),
  name: z.string().trim().max(160).optional(),
})

function remoteView(p: Awaited<ReturnType<typeof listMagpieProviders>>[number]) {
  return {
    id: p.id,
    name: p.name,
    baseUrl: p.baseUrl,
    rootUrl: p.remoteMagpie?.rootUrl ?? '',
    enabled: !p.off,
    exposed: p.exposed,
    models: p.models.map((m) => String(m.id ?? '')).filter(Boolean),
  }
}

const adminRelayMagpieRemoteRoutes: FastifyPluginAsync = async (server) => {
  server.addHook('preHandler', requireAdmin)
  server.addHook('onRequest', async (_request, reply) => {
    reply.header('cache-control', 'no-store')
  })

  server.get('/relay/magpie-remote', async (request, reply) => {
    try {
      const providers = await listMagpieProviders()
      return reply.send(
        success({
          providers: providers.filter((p) => p.remoteMagpie).map(remoteView),
        }),
      )
    } catch (e) {
      request.log.error(e)
      return reply.status(500).send(error(500, '列出远程 Magpie 失败'))
    }
  })

  const refreshBodySchema = z.object({ cardId: z.string().trim().max(200).optional() }).strict()

  const quotasError = (reply: FastifyReply, e: unknown) => {
    if (e instanceof MagpieAdminError) {
      return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
    }
    if (e instanceof RemoteMagpieError) {
      return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
    }
    return null
  }

  server.get('/relay/magpie-remote/:id/quotas', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    try {
      const conn = await getRemoteMagpieConnection(id)
      const result = await fetchRemoteMagpieQuotas({ rootUrl: conn.rootUrl, apiKey: conn.apiKey })
      return reply.send(success({ providerId: conn.providerId, ...result }))
    } catch (e) {
      const mapped = quotasError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '读取远程 Magpie 配额失败'))
    }
  })

  server.post('/relay/magpie-remote/:id/quotas/refresh', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    const parsed = refreshBodySchema.safeParse(request.body ?? {})
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const conn = await getRemoteMagpieConnection(id)
      const result = await refreshRemoteMagpieQuotas({
        rootUrl: conn.rootUrl,
        apiKey: conn.apiKey,
        cardId: parsed.data.cardId,
      })
      return reply.send(success({ providerId: conn.providerId, ...result }))
    } catch (e) {
      const mapped = quotasError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '刷新远程 Magpie 配额失败'))
    }
  })

  server.post('/relay/magpie-remote/:id/refresh', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    try {
      const result = await refreshRemoteMagpieModels(id)
      return reply.send(
        success({
          provider: remoteView(result.provider),
          discovered: result.discovered,
          ...(typeof result.routingGroups === 'number'
            ? { routingGroups: result.routingGroups }
            : {}),
        }),
      )
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      if (e instanceof RemoteMagpieError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '刷新远程 Magpie 模型失败'))
    }
  })

  server.post('/relay/magpie-remote/:id/rediscover', async (request, reply) => {
    const id = String((request.params as { id?: string }).id ?? '').trim()
    try {
      const result = await rediscoverRemoteMagpieProvider(id)
      return reply.send(
        success({
          provider: remoteView(result.provider),
          rootUrl: result.rootUrl,
          changed: result.changed,
        }),
      )
    } catch (e) {
      const mapped = quotasError(reply, e)
      if (mapped) return mapped
      request.log.error(e)
      return reply.status(500).send(error(500, '局域网重连远程 Magpie 失败'))
    }
  })

  server.post('/relay/magpie-remote/connect', async (request, reply) => {
    const parsed = connectBodySchema.safeParse(request.body)
    if (!parsed.success) {
      return reply.status(400).send(error(400, parsed.error.issues[0]?.message ?? '参数错误'))
    }
    try {
      const result = await connectRemoteMagpie(parsed.data)
      return reply.send(
        success({
          provider: remoteView(result.provider),
          discovered: result.discovered,
          ...(typeof result.routingGroups === 'number'
            ? { routingGroups: result.routingGroups }
            : {}),
        }),
      )
    } catch (e) {
      if (e instanceof MagpieAdminError) {
        return reply.status(e.statusCode).send(error(e.statusCode, e.message, e.code))
      }
      request.log.error(e)
      return reply.status(500).send(error(500, '连接远程 Magpie 失败'))
    }
  })
}

export default adminRelayMagpieRemoteRoutes
